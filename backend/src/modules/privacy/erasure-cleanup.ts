import { randomUUID } from 'node:crypto';
import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { StorageService } from '../../infra/storage/storage.service';
import { AuditService } from '../../infra/audit/audit.service';
import { AnalyticsService } from '../../infra/analytics/analytics.service';
import { reconcileInactiveOwnerReviews } from '../organizations/organization-reviews.service';

/** Both completion paths use the same external-cleanup and journal prerequisites. */
export async function finishErasure(
  tx: Prisma.TransactionClient,
  requestId: string,
): Promise<boolean> {
  const request = await tx.dataSubjectRequest.findUniqueOrThrow({
    where: { id: requestId },
    include: { erasureCleanup: true, enquirySubjects: { select: { contactId: true } } },
  });
  if (!request.erasureCleanup?.completedAt) return false;
  const pending = await tx.enquiryPrivacyRedaction.count({
    where: {
      contactId: { in: request.enquirySubjects.map((subject) => subject.contactId) },
      checkpointedAt: null,
    },
  });
  if (pending) return false;
  const completed = await tx.dataSubjectRequest.updateMany({
    where: {
      id: requestId,
      kind: 'ERASURE',
      status: 'IN_PROGRESS',
      erasureAppliedAt: { not: null },
    },
    data: { status: 'COMPLETED', completedAt: new Date() },
  });
  return completed.count === 1;
}

interface ExternalCleanup {
  storage: StorageService;
  audit: AuditService;
  analytics: AnalyticsService;
}

/** Targets survive anonymization and process death. A lease fences stale acknowledgements. */
export class ErasureCleanup {
  constructor(
    private readonly prisma: PrismaService,
    private readonly external: ExternalCleanup,
  ) {}

  async run(requestId: string, force = false): Promise<boolean> {
    const row = await this.prisma.privacyErasureCleanup.findUnique({ where: { requestId } });
    if (!row) return false; // Never infer targets from an already anonymized historical request.
    if (row.completedAt) {
      const request = await this.prisma.dataSubjectRequest.findUniqueOrThrow({
        where: { id: requestId },
        select: { status: true },
      });
      return request.status === 'COMPLETED'
        ? this.reapplyRedactions({ ...row, completedAt: row.completedAt })
        : this.finishWaiting(requestId);
    }
    const now = new Date();
    const leaseId = randomUUID();
    const claimed = await this.prisma.privacyErasureCleanup.updateMany({
      where: {
        requestId,
        completedAt: null,
        ...(force ? {} : { nextAttemptAt: { lte: now } }),
        OR: [{ leaseUntil: null }, { leaseUntil: { lte: now } }],
      },
      data: { leaseId, leaseUntil: new Date(now.getTime() + 300_000), attempts: { increment: 1 } },
    });
    if (!claimed.count) {
      if (force) throw new ConflictException('External erasure is already being carried out');
      return false;
    }
    try {
      await this.removeTargets(row);
      return await this.prisma.$transaction(async (tx) => {
        const accepted = await tx.privacyErasureCleanup.updateMany({
          where: { requestId, leaseId, completedAt: null },
          data: {
            completedAt: new Date(),
            leaseId: null,
            leaseUntil: null,
            fileUrls: [],
            privateMediaIds: [],
            auditEmail: null,
            nextAttemptAt: new Date(Date.now() + 3_600_000),
          },
        });
        return accepted.count > 0 && finishErasure(tx, requestId);
      });
    } catch {
      await this.prisma.privacyErasureCleanup.updateMany({
        where: { requestId, leaseId, completedAt: null },
        data: { leaseId: null, leaseUntil: null, nextAttemptAt: new Date(Date.now() + 60_000) },
      });
      return false;
    }
  }

  private async reapplyRedactions(row: {
    requestId: string;
    guestIds: string[];
    accountId: string | null;
    completedAt: Date;
  }): Promise<boolean> {
    if (row.completedAt.getTime() < Date.now() - 730 * 86_400_000) {
      await this.prisma.privacyErasureCleanup.update({
        where: { requestId: row.requestId },
        data: { guestIds: [], accountId: null },
      });
      return true;
    }
    const results = await Promise.allSettled([
      ...(row.accountId
        ? [this.external.audit.forgetPerson({ email: null, userId: row.accountId })]
        : []),
      this.external.analytics.forgetGuests(row.guestIds),
    ]);
    const isComplete = results.every((result) => result.status === 'fulfilled');
    await this.prisma.privacyErasureCleanup.update({
      where: { requestId: row.requestId },
      data: { nextAttemptAt: new Date(Date.now() + (isComplete ? 3_600_000 : 60_000)) },
    });
    return isComplete;
  }

  private async finishWaiting(requestId: string): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const isComplete = await finishErasure(tx, requestId);
      if (!isComplete)
        await tx.privacyErasureCleanup.update({
          where: { requestId },
          data: { nextAttemptAt: new Date(Date.now() + 60_000) },
        });
      return isComplete;
    });
  }

  private async removeTargets(row: {
    fileUrls: string[];
    guestIds: string[];
    privateMediaIds: string[];
    auditEmail: string | null;
    accountId: string | null;
  }) {
    const { storage, audit, analytics } = this.external;
    const results = await Promise.allSettled([
      ...row.fileUrls.map((url) => storage.removeByUrlStrict(url)),
      ...(row.auditEmail
        ? [audit.forgetPerson({ email: row.auditEmail, userId: row.accountId })]
        : []),
      analytics.forgetGuests(row.guestIds),
      ...(row.accountId ? [reconcileInactiveOwnerReviews(this.prisma, row.accountId)] : []),
    ]);
    if (results.some((result) => result.status === 'rejected'))
      throw new Error('External erasure pending');
    const pendingMedia = await this.prisma.guestMedia.count({
      where: { id: { in: row.privateMediaIds }, clearedAt: null },
    });
    if (pendingMedia) throw new Error('Private media cleanup pending');
  }
}
