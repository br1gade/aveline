import { ObservabilityPrivacy } from '../../src/infra/analytics/observability-privacy';
import { PrismaService } from '../../src/prisma/prisma.service';
import { seedEvent } from '../fixtures/event.fixture';
import { disconnectTestDatabase, resetTestDatabase, testPrisma } from '../setup/test-database';

describe('observability appends across erasure', () => {
  const prisma = testPrisma();
  const privacy = new ObservabilityPrivacy(prisma as unknown as PrismaService);
  beforeEach(() => resetTestDatabase());
  afterAll(() => disconnectTestDatabase());

  it.each(['account', 'guest'] as const)(
    'holds %s erasure behind an in-flight append and strips subsequent writes',
    async (kind) => {
      const { eventId } = await seedEvent(prisma);
      const guest = await prisma.guest.findFirstOrThrow({ where: { eventId } });
      const user = await prisma.user.create({
        data: { email: 'append@example.test', name: 'Append subject' },
      });
      const subject = kind === 'account' ? { userId: user.id } : { guestId: guest.id };
      const close = () =>
        prisma.$transaction(async (tx) => {
          await tx.$executeRawUnsafe("SET LOCAL lock_timeout = '50ms'");
          if (kind === 'account')
            await tx.user.update({ where: { id: user.id }, data: { deletedAt: new Date() } });
          else
            await tx.guest.update({ where: { id: guest.id }, data: { anonymizedAt: new Date() } });
        });
      await privacy.run(subject, async (isErased) => {
        expect(isErased).toBe(false);
        // A real competing transaction cannot commit while the append holds its subject lock.
        await expect(close()).rejects.toThrow(/lock timeout/);
      });
      await close();
      const append = jest.fn().mockResolvedValue(undefined);
      await privacy.run(subject, append);
      expect(append).toHaveBeenCalledWith(true);
    },
  );
});
