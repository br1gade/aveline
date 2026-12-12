// Run with plain Node in the disposable rehearsal, outside Jest's VM loader.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';
const require = createRequire(import.meta.url);
const { MongoClient } = require('mongodb');
const { MongoConnection } = require('../dist/infra/analytics/mongo-connection');
const { ObservabilityPrivacy } = require('../dist/infra/analytics/observability-privacy');
const { PrismaService } = require('../dist/prisma/prisma.service');
const { AnalyticsService, ANALYTICS_COLLECTION, VIEW_RETENTION_SECONDS } = require('../dist/infra/analytics/analytics.service');
const { AuditService, AUDIT_COLLECTION, AUDIT_RETENTION_SECONDS } = require('../dist/infra/audit/audit.service');
const url = new URL(process.env.MONGO_URL);
assert.match(url.pathname, /_test$/u, 'Mongo smoke requires an explicitly disposable test database');
assert.match(new URL(process.env.DATABASE_URL).pathname, /_test$/u, 'Postgres smoke requires an explicitly disposable test database');
const connection = new MongoConnection(() => new MongoClient(url.href, { serverSelectionTimeoutMS: 500, connectTimeoutMS: 500 }));
const prisma = new PrismaService();
const privacy = new ObservabilityPrivacy(prisma);
const analytics = new AnalyticsService(connection, true, 1000, privacy);
const audit = new AuditService(connection, privacy);
const eventId = randomUUID(); const guestId = randomUUID(); const userId = randomUUID();
let organizationId;
let stage = 'seed subjects';
try {
  const organization = await prisma.organization.create({ data: { name: 'Synthetic Mongo rehearsal' } });
  organizationId = organization.id;
  await prisma.event.create({ data: { id: eventId, organizationId, type: 'WEDDING', title: 'Synthetic', hostsLabel: 'Synthetic hosts', startsAt: new Date(Date.now() + 86_400_000) } });
  const household = await prisma.household.create({ data: { eventId, name: 'Synthetic household' } });
  await prisma.guest.create({ data: { id: guestId, eventId, householdId: household.id, firstName: 'Synthetic', token: randomUUID() } });
  await prisma.user.create({ data: { id: userId, email: `${userId}@example.test`, name: 'Synthetic' } });
  stage = 'connect';
  await connection.probe();
  await analytics.ensureIndexes();
  await audit.ensureIndexes();
  stage = 'active subject writes';
  await analytics.recordInvitationView({ slug: 'synthetic', eventId, locale: 'hy', guestId, referrer: 'synthetic-referrer' });
  await analytics.recordInvitationView({ slug: 'synthetic', eventId, locale: 'en' });
  const entry = { action: 'synthetic.read', method: 'GET', route: '/synthetic', userId, email: 'synthetic@example.test', organizationId: null, eventId, statusCode: 200, requestId: null, at: new Date() };
  await audit.record({ ...entry });
  const summary = await analytics.invitationViewSummary(eventId);
  assert.equal(summary.totalViews, 2);
  assert.deepEqual(summary.byLocale.map((row) => row.locale).sort(), ['en', 'hy']);
  assert.equal((await audit.forEvent(eventId)).length, 1);
  const db = await connection.db();
  assert.equal((await db.collection(ANALYTICS_COLLECTION).findOne({ eventId, locale: 'hy' })).guestId, guestId);
  assert.equal((await audit.forEvent(eventId))[0].email, entry.email);
  stage = 'retention indexes';
  for (const [collection, seconds] of [[ANALYTICS_COLLECTION, VIEW_RETENTION_SECONDS], [AUDIT_COLLECTION, AUDIT_RETENTION_SECONDS]]) {
    const indexes = await db.collection(collection).indexes();
    assert.ok(indexes.some((index) => index.expireAfterSeconds === seconds && index.key.at === 1));
    assert.ok(indexes.some((index) => index.key.eventId === 1 && index.key.at === -1));
  }
  stage = 'redact existing records';
  await analytics.forgetGuests([guestId]);
  await audit.forgetPerson({ userId, email: entry.email });
  const view = await db.collection(ANALYTICS_COLLECTION).findOne({ eventId, locale: 'hy' });
  assert.equal(view.guestId, undefined);
  assert.equal(view.referrer, undefined);
  assert.equal((await audit.forEvent(eventId))[0].email, null);
  assert.equal((await analytics.invitationViewSummary(eventId)).totalViews, 2);
  stage = 'late writes after erasure';
  await prisma.guest.update({ where: { id: guestId }, data: { anonymizedAt: new Date() } });
  await prisma.user.update({ where: { id: userId }, data: { deletedAt: new Date() } });
  await analytics.recordInvitationView({ slug: 'synthetic', eventId, locale: 'ru', guestId, referrer: 'late-referrer' });
  await audit.record({ ...entry, requestId: 'after-erasure' });
  const late = await db.collection(ANALYTICS_COLLECTION).findOne({ eventId, locale: 'ru' });
  assert.equal(late.guestId, undefined); assert.equal(late.referrer, undefined);
  assert.equal((await analytics.invitationViewSummary(eventId)).totalViews, 3);
  assert.equal((await db.collection(AUDIT_COLLECTION).findOne({ eventId, requestId: 'after-erasure' })).email, null);
  console.log('Native Mongo: real writes, aggregates, retention indexes, erasure and late-write fencing passed.');
} catch (error) {
  console.error(`Native Mongo smoke failed at ${stage} (${error.name}, ${error.code ?? 'no-code'}); no connection credentials logged.`);
  process.exitCode = 1;
} finally {
  if (organizationId) {
    await prisma.event.deleteMany({ where: { id: eventId } });
    await prisma.organization.deleteMany({ where: { id: organizationId } });
    await prisma.user.deleteMany({ where: { id: userId } });
  }
  await prisma.$disconnect();
  await connection.close();
}
