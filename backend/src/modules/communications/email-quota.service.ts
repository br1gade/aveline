import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { advanceEmailQuota, EmailQuotaSettings, EmailQuotaState } from './email-quota';

export class EmailQuotaWaitError extends Error {
  constructor(readonly retryAt: Date) { super('Waiting for the email provider budget'); }
}
export class AccountEmailQuotaWaitError extends EmailQuotaWaitError {}

/** Both budgets commit together; account mail can use at most 20% of the daily provider allowance. */
export class EmailQuotaService {
  constructor(private readonly prisma: PrismaService) {}

  async reserve(templateKey?: string | null): Promise<Date | null> {
    const settings = quotaSettings();
    if (!settings) return null;
    const result = await this.prisma.$transaction(async (tx) => {
      const global = await this.advance(tx, 'email', settings);
      if (global.retryAt) return { retryAt: global.retryAt, accountOnly: false };
      if (templateKey?.startsWith('account.')) {
        const account = await this.advance(tx, 'account-email', {
          ...settings,
          perDay: Math.max(1, Math.floor(settings.perDay / 5)),
        });
        if (account.retryAt) return { retryAt: account.retryAt, accountOnly: true };
        await this.save(tx, 'account-email', account);
      }
      await this.save(tx, 'email', global);
      return { retryAt: null, accountOnly: false };
    });
    if (result.accountOnly && result.retryAt) throw new AccountEmailQuotaWaitError(result.retryAt);
    return result.retryAt;
  }

  private async advance(tx: Prisma.TransactionClient, scope: string, settings: EmailQuotaSettings) {
    await tx.$executeRaw`
        INSERT INTO email_send_quotas (scope, credits, "refilledAt", "dayStartedAt", "usedToday")
        VALUES (${scope}, ${BigInt(settings.burst) * 60_000n}, clock_timestamp(),
                DATE_TRUNC('day', NOW() AT TIME ZONE 'UTC'), 0)
        ON CONFLICT (scope) DO NOTHING`;
      const [state] = await tx.$queryRaw<(EmailQuotaState & { now: Date })[]>`
        SELECT "credits", "refilledAt", "dayStartedAt", "usedToday", clock_timestamp() AS now
          FROM email_send_quotas WHERE scope = ${scope} FOR UPDATE`;
    return advanceEmailQuota(state, settings, state.now);
  }

  private async save(
    tx: Prisma.TransactionClient,
    scope: string,
    state: ReturnType<typeof advanceEmailQuota>,
  ) {
    const { retryAt: _retryAt, ...data } = state;
      await tx.emailSendQuota.update({ where: { scope }, data });
  }
}

function quotaSettings(): EmailQuotaSettings | null {
  const env = process.env;
  if (env.NODE_ENV !== 'production' && !env.EMAIL_SENDS_PER_MINUTE && !env.EMAIL_SENDS_PER_DAY) return null;
  const perMinute = Number(env.EMAIL_SENDS_PER_MINUTE ?? 60);
  return { perMinute, perDay: Number(env.EMAIL_SENDS_PER_DAY ?? 1000), burst: Math.min(Number(env.EMAIL_SEND_BURST ?? 5), perMinute) };
}
