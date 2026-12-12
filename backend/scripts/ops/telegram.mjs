/** Registration is an explicit operator step after bot/domain setup, never part of a deploy. */
export async function registerTelegram(profile, fetchImpl = fetch) {
  const env = profile.env;
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_WEBHOOK_SECRET || !env.TELEGRAM_BOT_USERNAME)
    throw new Error('Configure bot token, username and webhook secret first');
  const origin = new URL(env.PUBLIC_APP_URL);
  if (origin.protocol !== 'https:' || origin.username || origin.password)
    throw new Error('Telegram requires a public HTTPS application origin');
  const call = async (method, body) => {
    try {
      const response = await fetchImpl(
        `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/${method}`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(15_000),
        },
      );
      const reply = await response.json();
      if (!response.ok || reply.ok !== true) throw new Error('Provider rejected registration');
      return reply.result;
    } catch {
      throw new Error(
        'Telegram setup failed; inspect the bot/account configuration. Provider URL and credentials withheld.',
      );
    }
  };
  const bot = await call('getMe', {});
  if (bot.username !== env.TELEGRAM_BOT_USERNAME)
    throw new Error('Configured bot username does not match its token');
  await call('setWebhook', {
    url: new URL('/api/v1/webhooks/telegram', origin).href,
    secret_token: env.TELEGRAM_WEBHOOK_SECRET,
    allowed_updates: ['message'],
    drop_pending_updates: false,
  });
}
