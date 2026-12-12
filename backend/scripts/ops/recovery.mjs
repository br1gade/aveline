import { mkdir, readFile, writeFile, access, lstat } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { arch } from 'node:os';
import { compose, context, record, readState, withDeploymentLock } from './runtime.mjs';
import { decodeEnvironment, saveEnvironment } from './config.mjs';
import { releasePlan, WRITERS } from './plan.mjs';

export const RECOVERY_SERVICES = [...WRITERS, 'web', 'caddy', 'garage', 'postgres', 'redis'];
const RECOVERY_FILE = 'recovery-state.json';
export async function recoveryState(profile) {
  try {
    return JSON.parse(await readFile(join(profile.directory, RECOVERY_FILE), 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw new Error('Invalid recovery state; keep services stopped');
  }
}
export async function requireCompletedRecovery(profile) {
  const state = await recoveryState(profile);
  if (state && state.status !== 'accepted')
    throw new Error(
      'Recovery is incomplete; keep writers stopped and finish or review recovery before deployment/backup',
    );
}
function validateRequest(ctx, values, command) {
  if (values.confirm !== ctx.profile.settings.project)
    throw new Error('Use --confirm with the exact project name');
  if (
    command === 'restore' &&
    (!values['latest-verified'] ||
      !/^\d+$/.test(values.sequence ?? '') ||
      !Number.isSafeInteger(Number(values.sequence)))
  )
    throw new Error(
      'Restore requires --latest-verified and an independently verified latest journal --sequence',
    );
  if (!/^[a-zA-Z0-9_-]{1,100}$/.test(values['run-id'] ?? ''))
    throw new Error('A valid --run-id is required');
  if (command === 'restore' && values['confirm-db'] !== ctx.profile.env.POSTGRES_DB)
    throw new Error('Use --confirm-db with the exact configured database name');
  releasePlan(ctx.profile, ctx.images, { isMaintenance: true });
}
async function requireStopped(ctx) {
  const running = (
    await compose(ctx, ['ps', '--services', '--status', 'running'], 'verify recovery quiescence')
  )
    .trim()
    .split(/\s+/);
  if (RECOVERY_SERVICES.some((service) => running.includes(service)))
    throw new Error('Stop application, edge, database and Garage services before restore');
  try {
    await access(join(ctx.profile.directory, 'backup-state/resume-services'));
  } catch (error) {
    if (error.code === 'ENOENT') return;
    throw error;
  }
  throw new Error('A capture resume journal is pending; resolve it before recovery');
}
export async function fetchRecovery(ctx, values) {
  validateRequest(ctx, values, 'fetch-recovery');
  return withDeploymentLock(ctx, async () => {
    const root = join(ctx.profile.directory, 'recovery');
    await mkdir(root, { recursive: true, mode: 0o700 });
    await compose(
      ctx,
      [
        'run',
        '--rm',
        '--no-deps',
        '-v',
        `${root}:/recovery`,
        '--entrypoint',
        '/bin/sh',
        'backup',
        '/scripts/fetch-recovery.sh',
        values['run-id'],
        `/recovery/${values['run-id']}`,
      ],
      'download and verify encrypted recovery set',
      1800000,
    );
    console.log(
      'Recovery set fetched and verified in the private profile. No database or media were changed.',
    );
  });
}
export async function restoreRecovery(ctx, values) {
  validateRequest(ctx, values, 'restore');
  return withDeploymentLock(ctx, async () => {
    await requireStopped(ctx);
    const previous = await recoveryState(ctx.profile);
    if (
      previous &&
      previous.status !== 'accepted' &&
      (!values.retry || previous.runId !== values['run-id'])
    )
      throw new Error(
        'An earlier recovery is incomplete; preserve its targets and review recovery-state.json',
      );
    const directory = join(
      ctx.profile.directory,
      'recovery',
      values['run-id'],
      'backups',
      values['run-id'],
    );
    const snapshot = await readSnapshot(ctx, directory, values);
    const suffix = randomUUID();
    const volumes = Object.fromEntries(
      ['POSTGRES_VOLUME', 'GARAGE_DATA_VOLUME', 'GARAGE_META_VOLUME'].map((key) => [
        key,
        `${ctx.profile.settings.project}-restore-${suffix}-${key.toLowerCase().replaceAll('_', '-')}`,
      ]),
    );
    const state = {
      status: 'restoring',
      runId: values['run-id'],
      volumes,
      previousVolumes: Object.fromEntries(
        Object.keys(volumes).map((key) => [key, ctx.profile.env[key] ?? null]),
      ),
      images: ctx.images,
      sequence: values.sequence,
    };
    if (previous) await record(ctx.profile, `recovery-history-${suffix}.json`, previous);
    await record(ctx.profile, RECOVERY_FILE, state);
    await preserveProfile(ctx.profile, suffix);
    const identity = Object.fromEntries(
      RESTORED_IDENTITY_KEYS.map((key) => [key, snapshot.env[key] ?? '']),
    );
    Object.assign(ctx.profile.env, identity, volumes, {
      API_IMAGE: ctx.images.api,
      BACKUP_IMAGE: ctx.images.backup,
      WEB_IMAGE: ctx.images.web,
      PILOT_MODE: 'true',
      SALES_INTAKE_ENABLED: 'false',
      TEMPLATE_PUBLISH_ENABLED: 'false',
    });
    await writeFile(join(ctx.profile.directory, 'garage.toml'), snapshot.garage, { mode: 0o600 });
    await saveEnvironment(ctx.profile);
    const target = context(ctx.profile, ctx.images);
    await compose(
      target,
      ['up', '-d', '--no-deps', '--force-recreate', '--wait', '--wait-timeout', '90', 'postgres'],
      'start fresh recovery database',
    );
    await compose(
      target,
      [
        'run',
        '--rm',
        '--no-deps',
        '-e',
        'RESTORE_QUIESCED=true',
        '-e',
        `RESTORE_DATABASE_CONFIRMATION=${values['confirm-db']}`,
        '-v',
        `${directory}:/recovery-set:ro`,
        'restore',
        '/recovery-set',
      ],
      'restore paired database and fresh media volumes',
      1800000,
    );
    await compose(
      target,
      ['run', '--rm', '--no-deps', 'migrate'],
      'migrate restored database',
      600000,
    );
    await compose(
      target,
      [
        'run',
        '--rm',
        '--no-deps',
        '-e',
        'RESTORE_QUIESCED=true',
        '-e',
        'SALES_PRIVACY_JOURNAL_LATEST_VERIFIED=true',
        '-e',
        `SALES_PRIVACY_RESTORE_SEQUENCE=${values.sequence}`,
        'privacy-recovery',
      ],
      'replay independently preserved latest privacy journal',
    );
    await record(ctx.profile, RECOVERY_FILE, {
      ...state,
      status: 'awaiting-acceptance',
      restoredAt: new Date().toISOString(),
    });
    console.log(
      'Restored into fresh volumes; old data and the independent journal were preserved. Writers remain stopped. Inspect data, then use restore-accept before an explicit apply.',
    );
  });
}
async function readSnapshot(ctx, directory, values) {
  for (const name of ['manifest.json', 'env.production', 'garage.toml']) {
    const info = await lstat(join(directory, name));
    if (!info.isFile() || info.isSymbolicLink())
      throw new Error('Recovery metadata must be regular files');
  }
  const manifest = JSON.parse(await readFile(join(directory, 'manifest.json'), 'utf8'));
  if (
    manifest.architecture !== ({ x64: 'x86_64', arm64: 'aarch64' }[arch()] ?? arch()) ||
    manifest.garageVersion !== 'v2.1.0'
  )
    throw new Error('Recovery requires compatible CPU architecture and Garage version');
  const env = decodeEnvironment(await readFile(join(directory, 'env.production'), 'utf8'));
  if (
    manifest.formatVersion !== 1 ||
    manifest.runId !== values['run-id'] ||
    manifest.database !== values['confirm-db'] ||
    env.COMPOSE_PROJECT_NAME !== ctx.profile.settings.project
  )
    throw new Error('Recovery snapshot does not match this project, run or database');
  if (
    env.SALES_PRIVACY_JOURNAL_KEY !== ctx.profile.env.SALES_PRIVACY_JOURNAL_KEY ||
    env.PRIVACY_JOURNAL_VOLUME !== ctx.profile.env.PRIVACY_JOURNAL_VOLUME
  )
    throw new Error('Independently restore the original journal identity before database recovery');
  return { env, garage: await readFile(join(directory, 'garage.toml'), 'utf8') };
}
async function preserveProfile(profile, suffix) {
  const directory = join(profile.directory, `before-recovery-${suffix}`);
  await mkdir(directory, { mode: 0o700 });
  for (const name of ['.env', '.runtime.env', 'garage.toml'])
    await writeFile(join(directory, name), await readFile(join(profile.directory, name)), {
      flag: 'wx',
      mode: 0o600,
    });
}
export async function acceptRecovery(ctx, values) {
  validateRequest(ctx, values, 'restore-accept');
  return withDeploymentLock(ctx, async () => {
    const state = await recoveryState(ctx.profile);
    if (!state || state.status !== 'awaiting-acceptance' || state.runId !== values['run-id'])
      throw new Error('No matching fully restored recovery is awaiting acceptance');
    const previous = await readState(ctx.profile);
    await record(ctx.profile, 'release-state.json', {
      ...state.images,
      previous,
      recoveredAt: new Date().toISOString(),
    });
    await record(ctx.profile, RECOVERY_FILE, {
      ...state,
      status: 'accepted',
      acceptedAt: new Date().toISOString(),
    });
    console.log('Recovery accepted. No writers were started; use an explicit reviewed apply.');
  });
}
const RESTORED_IDENTITY_KEYS = [
  'JWT_SECRET',
  'POSTGRES_USER',
  'POSTGRES_PASSWORD',
  'POSTGRES_DB',
  'DATABASE_URL',
  'S3_ENDPOINT',
  'S3_REGION',
  'S3_BUCKET',
  'S3_ACCESS_KEY_ID',
  'S3_SECRET_ACCESS_KEY',
  'PRIVATE_S3_BUCKET',
  'MEDIA_BUCKET_HOST',
];
