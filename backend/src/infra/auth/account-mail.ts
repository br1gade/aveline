import { MessageChannel, Prisma, VerificationPurpose } from '@prisma/client';
import { Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CommunicationsService } from '../../modules/communications/communications.service';
import { hashRefreshToken, newRefreshToken } from './token.util';

const HOUR = 3_600_000;
const PURPOSES = {
  PASSWORD_RESET: {
    templateKey: 'account.password-reset',
    path: '/reset-password',
    lifetime: HOUR,
  },
  EMAIL_VERIFICATION: {
    templateKey: 'account.verify-email',
    path: '/verify-email',
    lifetime: 24 * HOUR,
  },
} as const;

/** Recipient admission and credential/outbox replacement share the locked account transaction. */
export class AccountMail {
  private readonly logger = new Logger(AccountMail.name);
  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: CommunicationsService,
    private readonly appUrl: string,
  ) {
    for (const [purpose, copy] of Object.entries(PURPOSES)) {
      mail.checkBeforeSending(copy.templateKey, async (message) => {
        const tokenHash = message.dedupeKey?.split(':').at(-1);
        if (!tokenHash) return false;
        const token = await prisma.verificationToken.findFirst({
          where: {
            tokenHash,
            purpose: purpose as VerificationPurpose,
            usedAt: null,
            expiresAt: { gt: new Date() },
            user: { isActive: true, deletedAt: null, email: message.toAddress },
          },
          select: { id: true },
        });
        return token !== null;
      });
    }
  }

  async issue(
    userId: string,
    purpose: VerificationPurpose,
    locale: string,
  ): Promise<string | undefined> {
    return this.prisma
      .$transaction(async (tx) => {
        const user = await this.lockUser(tx, userId);
        if (!user?.isActive || user.deletedAt) return undefined;
        const copy = PURPOSES[purpose];
        if (!(await this.admitted(tx, user.email, copy.templateKey))) return undefined;
        const token = newRefreshToken();
        const tokenHash = hashRefreshToken(token);
        await tx.verificationToken.deleteMany({ where: { userId, purpose, usedAt: null } });
        await tx.verificationToken.create({
          data: { userId, purpose, tokenHash, expiresAt: new Date(Date.now() + copy.lifetime) },
        });
        await tx.message.updateMany({
          where: {
            channel: 'EMAIL',
            toAddress: user.email,
            templateKey: copy.templateKey,
            status: 'QUEUED',
          },
          data: { status: 'CANCELLED', failureReason: 'Credential superseded' },
        });
        await this.mail.enqueueInTransaction(tx, {
          organizationId: null,
          channel: MessageChannel.EMAIL,
          templateKey: copy.templateKey,
          toAddress: user.email,
          locale,
          dedupeKey: `${copy.templateKey}:${tokenHash}`,
          variables: {
            name: user.name ?? user.email,
            link: `${this.appUrl}${copy.path}?token=${token}`,
          },
        });
        return token;
      })
      .catch(() => {
        this.logger.error('Could not atomically queue account credential mail');
        return undefined;
      });
  }

  async notice(userId: string, locale: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const user = await this.lockUser(tx, userId);
      if (
        !user?.isActive ||
        user.deletedAt ||
        !(await this.admitted(tx, user.email, 'account.already-registered'))
      )
        return;
      await this.mail.enqueueInTransaction(tx, {
        organizationId: null,
        channel: MessageChannel.EMAIL,
        templateKey: 'account.already-registered',
        toAddress: user.email,
        locale,
        dedupeKey: `account.already-registered:${userId}:${Math.floor(Date.now() / HOUR)}`,
        variables: {
          name: user.name ?? user.email,
          link: `${this.appUrl}/sign-in`,
          resetLink: `${this.appUrl}/reset-password`,
        },
      });
    });
  }

  private async lockUser(tx: Prisma.TransactionClient, userId: string) {
    await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
    return tx.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, name: true, isActive: true, deletedAt: true },
    });
  }

  private async admitted(
    tx: Prisma.TransactionClient,
    address: string,
    templateKey: string,
  ): Promise<boolean> {
    const now = Date.now();
    const scope = {
      channel: MessageChannel.EMAIL,
      toAddress: address,
      templateKey: { startsWith: 'account.' },
    };
    const [recent, hourly, daily] = await Promise.all([
      tx.message.count({
        where: { ...scope, templateKey, createdAt: { gt: new Date(now - 60_000) } },
      }),
      tx.message.count({ where: { ...scope, createdAt: { gt: new Date(now - HOUR) } } }),
      tx.message.count({ where: { ...scope, createdAt: { gt: new Date(now - 24 * HOUR) } } }),
    ]);
    return recent === 0 && hourly < 5 && daily < 10;
  }
}
