// Disposable Compose project only. Never adopt an existing application's volumes.
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:net';
import assert from 'node:assert/strict';
import { buildConfiguration, writeProfile, readProfile } from './ops/config.mjs';
import { applyRelease } from './ops/deploy.mjs';
import { fetchRecovery, restoreRecovery, acceptRecovery, RECOVERY_SERVICES } from './ops/recovery.mjs';
import { context, compose, docker, run } from './ops/runtime.mjs';
import { localResourceName } from './local-ci/scope.mjs';
async function reservePort() { const server = createServer(); await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve)); const port = server.address().port; await new Promise((resolve) => server.close(resolve)); return port; }
const root = await mkdtemp(join(tmpdir(), 'aveline-compose-'));
const profilePath = join(root, 'profile');
const project = localResourceName(`aveline-compose-${process.pid}-${randomBytes(3).toString('hex')}`, 'c');
const images = { api: process.env.OPS_REHEARSAL_IMAGE ?? 'aveline-api:ops-test', backup: process.env.OPS_REHEARSAL_BACKUP_IMAGE ?? 'aveline-backup:ops-test', web: process.env.OPS_REHEARSAL_WEB_IMAGE ?? 'aveline-web:ops-test' };
const RECOVERY_FIXTURE = `
import { PrismaClient } from '@prisma/client';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
const prisma = new PrismaClient();
const template = await prisma.designTemplate.findFirstOrThrow();
const event = await prisma.event.create({ data: { title: 'Recovery proof', hostsLabel: 'Synthetic hosts', type: 'WEDDING', startsAt: new Date(Date.now()+86400000), status: 'PUBLISHED', locales: ['en'], defaultLocale: 'en', organization: { create: { name: 'Disposable recovery' } }, invitation: { create: { slug: 'controller-recovery-proof', status: 'PUBLISHED', templateId: template.id } } } });
const household = await prisma.household.create({ data: { eventId: event.id, name: 'Synthetic household' } });
const guest = await prisma.guest.create({ data: { eventId: event.id, firstName: 'Synthetic', token: 'controller-recovery-synthetic-credential', householdId: household.id } });
await prisma.rsvp.create({ data: { guestId: guest.id } });
const storage = new S3Client({ endpoint: process.env.S3_ENDPOINT, region: process.env.S3_REGION, forcePathStyle: true, credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY } });
await storage.send(new PutObjectCommand({ Bucket: process.env.S3_BUCKET, Key: 'controller-recovery-proof', Body: 'synthetic recovery media' }));
console.log(JSON.stringify({ slug: 'controller-recovery-proof', token: guest.token, guestId: guest.id }));
await prisma.$disconnect(); storage.destroy();`;
const RECOVERY_MEDIA = `
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
const storage = new S3Client({ endpoint: process.env.S3_ENDPOINT, region: process.env.S3_REGION, forcePathStyle: true, credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY } });
const object = await storage.send(new GetObjectCommand({ Bucket: process.env.S3_BUCKET, Key: 'controller-recovery-proof' }));
console.log(await object.Body.transformToString()); storage.destroy();`;
let ctx; let wasScopeAccepted = false; let didSucceed = false;
try {
  const config = buildConfiguration({ mode: 'local', project, apiPort: await reservePort(), mediaPort: await reservePort(), mailPort: await reservePort() });
  config.env.RESTIC_REPOSITORY = '/backups/.rehearsal-repository';
  config.env.RESTIC_PASSWORD = randomBytes(32).toString('hex');
  config.env.SMTP_PASSWORD = 'synthetic-$HOME-"-\\-password';
  await writeProfile(profilePath, config);
  ctx = context(await readProfile(profilePath), images);
  for (const args of [['ps', '-aq', '--filter', `label=com.docker.compose.project=${project}`], ['volume', 'ls', '-q', '--filter', `label=com.aveline.project=${project}`], ['volume', 'ls', '-q', '--filter', `label=com.docker.compose.project=${project}`]]) {
    assert.equal((await docker(ctx, args, 'verify disposable scope is new')).trim(), '');
  }
  wasScopeAccepted = true;
  await applyRelease(await readProfile(profilePath), images, project, { isPrebuilt: true });
  const profile = await readProfile(profilePath); ctx = context(profile, images);
  const origin = profile.env.PUBLIC_APP_URL;
  const report = await fetch(`${origin}/api/v1/health/ready`);
  assert.equal(report.status, 200);
  assert.match(report.headers.get('content-security-policy'), /default-src 'none'/);
  assert.equal((await fetch(`${origin}/healthz`)).status, 200);
  const home = await fetch(`${origin}/pricing`);
  assert.equal(home.status, 200);
  assert.match(home.headers.get('content-type'), /^text\/html/);
  assert.match(await home.text(), /Invitation/);
  const privacy = await fetch(`${origin}/privacy-request`);
  assert.equal(privacy.status, 200);
  assert.equal(privacy.headers.get('referrer-policy'), 'no-referrer');
  await privacy.body?.cancel();
  const id = (await compose(ctx, ['ps', '-q', 'api'], 'inspect API')).trim();
  const [container] = JSON.parse(await docker(ctx, ['inspect', id], 'inspect runtime configuration'));
  assert.ok(container.Config.Env.includes(`SMTP_PASSWORD=${config.env.SMTP_PASSWORD}`), 'dotenv must preserve literal special characters');
  assert.equal((await fetch(`${origin}/api/docs`)).status, 404);
  if (process.env.OPS_REHEARSAL_BROWSERS === 'true') {
    const result = await run('npm', ['--prefix', '../frontend', 'run', 'test:e2e', '--', '--project=desktop', '--project=phone', 'invitation-theme.spec.ts', 'guest-reply.spec.ts', 'account.spec.ts'], { timeout: 600000, env: { ...process.env, E2E_BASE_URL: origin, E2E_API_ORIGIN: origin, E2E_MAILPIT_URL: `http://127.0.0.1:${profile.env.LOCAL_MAIL_PORT}` }, profile, stage: 'real browser pilot journeys' });
    console.log(result.split('\n').filter((line) => /^\s*\d+ (passed|skipped)/.test(line)).join('\n'));
  }
  const proof = JSON.parse(await compose(ctx, ['run', '--rm', '--no-deps', '--entrypoint', 'node', 'migrate', '--input-type=module', '-e', RECOVERY_FIXTURE], 'seed synthetic recovery proof'));
  await compose(ctx, ['stop', '--timeout', '60', ...RECOVERY_SERVICES.filter((service) => !['postgres', 'garage', 'redis'].includes(service))], 'quiesce new installation for explicit journal initialization');
  await compose(ctx, ['run', '--rm', '--no-deps', '-e', 'RESTORE_QUIESCED=true', '-e', 'SALES_PRIVACY_NEW_INSTALL=true', 'privacy-recovery', 'initialize'], 'initialize independent zero journal for fresh disposable installation');
  await applyRelease(profile, images, project, { isPrebuilt: true });
  const state = JSON.parse(await readFile(join(profilePath, 'release-state.json'), 'utf8'));
  assert.equal(state.api, images.api); assert.equal(state.previous.api, images.api);
  assert.equal(state.web, images.web); assert.equal(state.previous.web, images.web);
  const sets = await compose(ctx, ['run', '--rm', '--no-deps', 'backup', 'sh', '-c', 'find /backups -name postgres.dump'], 'inspect local recovery sets');
  assert.ok(sets.includes('postgres.dump'));
  const runId = sets.trim().split('\n').at(-1).split('/').at(-2);
  await compose(ctx, ['run', '--rm', '--no-deps', 'backup', 'restic', 'init'], 'initialize encrypted local rehearsal repository');
  await compose(ctx, ['run', '--rm', '--no-deps', '-e', 'NODE_ENV=test', '-e', 'BACKUP_ALLOW_LOCAL_REPOSITORY=true', 'backup', '/bin/sh', '/scripts/backup-upload.sh', runId], 'encrypt and verify local recovery set');
  const values = { confirm: project, 'run-id': runId, 'confirm-db': profile.env.POSTGRES_DB, sequence: '0', 'latest-verified': true };
  await fetchRecovery(ctx, values);
  await compose(ctx, ['exec', '-T', 'redis', 'redis-cli', 'SET', 'recovery-cache-proof', 'discarded-timeline'], 'seed disposable old cache');
  await compose(ctx, ['stop', '--timeout', '60', ...RECOVERY_SERVICES], 'quiesce disposable recovery source');
  await restoreRecovery(ctx, values);
  const restored = await readProfile(profilePath);
  ctx = context(restored, images);
  assert.ok(restored.env.POSTGRES_VOLUME.includes('-restore-'));
  await assert.rejects(applyRelease(restored, images, project, { isPrebuilt: true }), /incomplete/);
  await acceptRecovery(ctx, values);
  await applyRelease(await readProfile(profilePath), images, project, { isPrebuilt: true });
  assert.equal((await compose(ctx, ['exec', '-T', 'redis', 'redis-cli', 'GET', 'recovery-cache-proof'], 'verify cache restarted empty')).trim(), '');
  const recovered = await fetch(`${origin}/api/v1/invitations/${proof.slug}/g/${proof.token}`);
  assert.equal(recovered.status, 200);
  assert.equal((await recovered.json()).guest.id, proof.guestId);
  const bytes = await compose(ctx, ['run', '--rm', '--no-deps', '--entrypoint', 'node', 'migrate', '--input-type=module', '-e', RECOVERY_MEDIA], 'verify recovered object bytes');
  assert.equal(bytes.trim(), 'synthetic recovery media');
  await compose(ctx, ['down', '--volumes', '--remove-orphans'], 'check normal teardown preserves independent journal');
  await docker(ctx, ['volume', 'inspect', `${project}-privacy-journal`], 'verify journal survives Compose volume teardown');
  didSucceed = true;
  console.log('Compose rehearsal passed: private config, real stores/Garage, migrations, seed, all worker heartbeats, gateway, redeploy, encrypted fetch, controller restore into fresh volumes, guest credential and media bytes.');
} catch { console.error(`Compose rehearsal failed; private diagnostic profile retained at ${profilePath}.`); process.exitCode = 1; }
finally {
  ctx ??= context(await readProfile(profilePath), images);
  if (wasScopeAccepted) await compose(ctx, ['down', '--volumes', '--remove-orphans'], 'remove disposable project').catch(() => undefined);
  if (wasScopeAccepted) await docker(ctx, ['volume', 'rm', `${project}-privacy-journal`], 'remove disposable independent journal').catch(() => undefined);
  if (wasScopeAccepted) {
    const volumes = (await docker(ctx, ['volume', 'ls', '-q', '--filter', `label=com.docker.compose.project=${project}`], 'find preserved disposable source volumes')).trim().split(/\s+/).filter(Boolean);
    if (volumes.length) await docker(ctx, ['volume', 'rm', ...volumes], 'remove preserved disposable source volumes');
  }
  if (didSucceed) await rm(root, { recursive: true, force: true });
}
