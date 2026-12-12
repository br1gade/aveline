import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerTelegram } from './ops/telegram.mjs';
const env = {
  PUBLIC_APP_URL: 'https://example.test',
  TELEGRAM_BOT_TOKEN: 'synthetic-token',
  TELEGRAM_BOT_USERNAME: 'aveline_test',
  TELEGRAM_WEBHOOK_SECRET: 'synthetic-secret',
};
test('registers the authenticated callback for the intended bot without discarding updates', async () => {
  const calls = [];
  await registerTelegram({ env }, async (url, options) => {
    calls.push({ url, body: JSON.parse(options.body) });
    return Response.json({
      ok: true,
      result: calls.length === 1 ? { username: env.TELEGRAM_BOT_USERNAME } : true,
    });
  });
  assert.match(calls[0].url, /getMe$/);
  assert.match(calls[1].url, /setWebhook$/);
  assert.deepEqual(calls[1].body, {
    url: 'https://example.test/api/v1/webhooks/telegram',
    secret_token: env.TELEGRAM_WEBHOOK_SECRET,
    allowed_updates: ['message'],
    drop_pending_updates: false,
  });
});
test('never registers a mismatched bot and never exposes credentials on failure', async () => {
  const calls = [];
  await assert.rejects(
    registerTelegram({ env }, async (url) => {
      calls.push(url);
      return Response.json({ ok: true, result: { username: 'other_bot' } });
    }),
    /does not match/,
  );
  assert.equal(calls.length, 1);
  await assert.rejects(
    registerTelegram({ env }, async () => {
      throw new Error(env.TELEGRAM_BOT_TOKEN);
    }),
    (error) => !error.message.includes(env.TELEGRAM_BOT_TOKEN),
  );
});
