import { ErasureCleanup, finishErasure } from '../../src/modules/privacy/erasure-cleanup';
import { privacyService } from '../fixtures/areas/privacy.fixture';
import { PrismaService } from '../../src/prisma/prisma.service';
import { StorageService } from '../../src/infra/storage/storage.service';
import { AuditService } from '../../src/infra/audit/audit.service';
import { AnalyticsService } from '../../src/infra/analytics/analytics.service';
import { disconnectTestDatabase, resetTestDatabase, testPrisma } from '../setup/test-database';

describe('durable external erasure recovery', () => {
  const prisma = testPrisma();
  beforeEach(() => resetTestDatabase());
  afterAll(() => disconnectTestDatabase());
  const plan = () =>
    prisma.dataSubjectRequest.create({
      data: {
        kind: 'ERASURE',
        status: 'IN_PROGRESS',
        subjectEmail: 'erased@example.test',
        dueAt: new Date(Date.now() + 86_400_000),
        erasureAppliedAt: new Date(),
        erasureCleanup: {
          create: {
        nextAttemptAt: new Date(0), fileUrls: ['https://files.test/signature'],
            guestIds: ['guest-erased'],
            privateMediaIds: [],
          },
        },
      },
    });
  const cleanup = (remove: jest.Mock) =>
    new ErasureCleanup(prisma as unknown as PrismaService, {
      storage: { removeByUrlStrict: remove } as unknown as StorageService,
      audit: { forgetPerson: jest.fn().mockResolvedValue(undefined) } as unknown as AuditService,
      analytics: {
        forgetGuests: jest.fn().mockResolvedValue(undefined),
      } as unknown as AnalyticsService,
    });

  it('resumes a due frozen plan through the scheduled service without redoing domain erasure', async () => {
    const request = await plan();
    await prisma.privacyErasureCleanup.update({
      where: { requestId: request.id },
      data: { attempts: 1, nextAttemptAt: new Date(0) },
    });
    const { service, afterCommit } = privacyService(prisma);
    await service.resumeErasures();
    expect(afterCommit.removedFiles).toEqual(['https://files.test/signature']);
    expect(
      (await prisma.dataSubjectRequest.findUniqueOrThrow({ where: { id: request.id } })).status,
    ).toBe('COMPLETED');
  });

  it('fences a stale owner after an expired lease is taken over', async () => {
    const request = await plan();
    let release!: () => void;
    let entered!: () => void;
    const started = new Promise<void>((resolve) => {
      entered = resolve;
    });
    const blocked = new Promise<void>((resolve) => {
      release = resolve;
    });
    const remove = jest
      .fn()
      .mockImplementationOnce(() => {
        entered();
        return blocked;
      })
      .mockResolvedValue(undefined);
    const first = cleanup(remove).run(request.id);
    await started;
    await expect(cleanup(remove).run(request.id, true)).rejects.toThrow(/already/);
    await prisma.privacyErasureCleanup.update({
      where: { requestId: request.id },
      data: { leaseUntil: new Date(0) },
    });
    expect(await cleanup(remove).run(request.id)).toBe(true);
    release();
    expect(await first).toBe(false);
    expect(
      await prisma.privacyErasureCleanup.findUniqueOrThrow({ where: { requestId: request.id } }),
    ).toMatchObject({ attempts: 2, leaseId: null, completedAt: expect.any(Date) });
  });

  it('does not let a finalizer complete a request before its external acknowledgement', async () => {
    const request = await plan();
    expect(await prisma.$transaction((tx) => finishErasure(tx, request.id))).toBe(false);
    expect(
      (await prisma.dataSubjectRequest.findUniqueOrThrow({ where: { id: request.id } })).status,
    ).toBe('IN_PROGRESS');
    expect(await cleanup(jest.fn().mockResolvedValue(undefined)).run(request.id)).toBe(true);
  });

  it('keeps retrying identifier redaction after completion without retaining file or contact targets', async () => {
    const request = await plan();
    const { service, afterCommit } = privacyService(prisma);
    await service.resumeErasures();
    await prisma.privacyErasureCleanup.update({
      where: { requestId: request.id },
      data: { nextAttemptAt: new Date(0) },
    });
    await service.resumeErasures();
    expect(afterCommit.forgottenGuests).toEqual([['guest-erased'], ['guest-erased']]);
    expect(afterCommit.removedFiles).toHaveLength(1);
    expect(
      await prisma.privacyErasureCleanup.findUniqueOrThrow({ where: { requestId: request.id } }),
    ).toMatchObject({ fileUrls: [], auditEmail: null, guestIds: ['guest-erased'] });
  });
});
