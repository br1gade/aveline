# Going Live

> **Status: under local development. Not live, no production deployment, no
> real users, no real money.** Everything runs on one developer machine
> against local containers.

This is what has to be true before that changes. Nothing here is a
nice-to-have — each item is either a way to lose money, lose data, or lose a
customer's trust.

Use [TODO.md](TODO.md) for the remaining pilot tasks, required inputs, owners and
proposed post-pilot batches. This document remains the release requirements checklist.

---

## 1. Blocking — cannot go live without these

### Code

The [30 November code/build audit](CODE_BUILD_AUDIT_2026-11-30.md) found
additional confirmed work. **A passing build is not approval for real-user
operation while these defects remain.** The audited candidate is `dev` at
`3c26249`; `main` is `1c4a484` and has the same backend.

| Audit item | Affected release | Code/build status and remaining scope |
|---|---|---|
| **CB-01 — stale refresh after logout/new login** | Real-user pilot and live | **Built 12 December 2026.** stable shared login identity, scoped logout, serialized refresh/logout and request replay fencing; staging acceptance remains |
| **CB-02 / FR-162 — account-email amplification** | Real-user pilot and live | **Built 12 December 2026.** recipient cooldown/caps, atomic token/outbox writes, stale-token suppression and account sub-budget; real sender delivery remains |
| **CB-03 / FR-163 — nondurable external erasure** | Real-user pilot and live | **Built 12 December 2026.** frozen external cleanup plans, scheduled lease-fenced retry, write fences and redaction tombstones; remote recovery acceptance remains |
| **CB-04 — frontend release gate** | Release publishing | **Built 12 December 2026.** release publishing requires backend and frontend verification for the same revision |
| **CB-05 / FR-164 — existing mail-copy upgrades** | Upgrades after approved copy changes | Refresh unedited platform copy safely while preserving operator edits; production seed currently only fills missing rows |
| **CB-06 / FR-189 — unknown-refund resolution** | Paid live | Record authoritative bank evidence through an audited settlement/release path; preserve the correct held claim while outcome remains unknown |
| **CB-07 / FR-190 — provider evidence minimization** | Paid live | Allowlist bank evidence and handle retained subject data in export/erasure; raw provider objects are currently stored verbatim |
| **CB-08 — payment button after uncertainty** | Paid live | Remove further payment initiation after an uncertain/no-bank-page answer; keep support guidance |
| **CB-09 — palette/font stand-ins** | Conditional pilot/design gate | **Built 12 December 2026.** Built for classic/minimal: named/custom palette roles and approved four-Noto rendering; human design acceptance remains |

**CB-10**, staff maintenance accepting a floating image before a recorded
deployment, is conditional operator hardening. It is not an unconditional
normal-release runtime blocker. See the audit for reproduction, scope and the
separate configuration, external-acceptance and business/legislation buckets.

Every open **P0 bugfix** and **P0 feature** in [BACKLOG.md](BACKLOG.md).
The original remaining P0 feature is the client. The user has also made the
expanded [implementation plan](PILOT_IMPLEMENTATION_PLAN.md) a release gate:
17 requested feature items, including all export formats, both attendance modes
and explicit reconfirmation when changing modes, multiple directory venues per
vendor, gallery, acknowledgements and final rehearsal. Native F22 is the one
explicit exception. Repeat the complete host/guest walkthrough in English, Russian
and Armenian after frontend integration. French was dropped for the pilot on
14 November 2026 (see the frontend row below). The tentative 25 October 2026
date can move; full scope takes priority.

The 24 October disposable backend rehearsal passed functional workflows, real
worker lease recovery and local privacy cleanup. The latest isolated load run passes
all eight local latency gates. Actual-host performance acceptance, required
human review of export/recovery-message translations and external/frontend acceptance still
block this pilot; see [local evidence](../backend/docs/PILOT_REHEARSAL.md).

**The client is merged into `dev` and `main`.** The combined tree passed
backend and frontend verification. A real local browser rehearsal covered
publishing numbered seats and zones, purchasing tickets in the four supported
languages, and door admission. The wider host and guest walkthrough and
production-host acceptance remain release gates.

The client adopted FR-46, FR-62, FR-76, FR-79, FR-115, FR-128, FR-130, FR-134 and
FR-135 on 11 November 2026, after FR-73 and FR-74, and FR-96, FR-99, FR-104 and
FR-150 on 12 November. Its end-to-end suite (`frontend/test/e2e/`) has run
against a local development stack, not yet against staging. The remaining
frontend-facing gates are:

| Item | Evidence still needed |
|---|---|
| **FR-11** Production web service and origin | Same-origin release configuration is implemented. Deploy an attested staging release and verify canonical HTTPS, SSR, mail links and a simulated payment return |
| **FR-46** Guest gallery uploads | Adopted. Verify on staging that new invitations start with uploads off, existing invitations keep their behavior, and disabling uploads preserves approved photo reads |
| **FR-76 / FR-79** Door screen | Adopted. Rehearse check-in on a phone against the real API; the QR camera has never read a real code |
| **FR-115 / FR-128 / FR-135** Client adoption | Adopted. Exercise artwork, export delivery and the scheduled Free controls against the real backend. Then switch the artwork default to asset IDs and remove the token-bearing artwork paths |
| **FR-96 / FR-99 / FR-104 / FR-150** Side labels, suppressions, brief language, erased guests at the door | Adopted 12 November 2026. The suppression list is paged, a breaking change: release the backend and client together |
| **FR-42 / FR-9** What the guest page draws | Built-in classic/minimal palette/custom-color and approved four-Noto rendering are implemented (CB-09). Complete real-browser and human design acceptance before sign-off |
| **Frontend CI and the client's suite on staging** | The frontend workflow runs on relevant pushes/PRs and supports reuse. Release publishing now requires that dependency for the same revision (CB-04); `ci:local` remains backend-only. Pass `frontend/test/e2e/` against staging on the supported browsers/widths. Production-mode staging has no fake bank/development routes: paid journeys either skip explicitly or use the bank's test environment |
| **Public build settings and privacy copy** | Set the support contacts and website address as release inputs (C-54). Then verify the public web origin, support links, token-safe server logs and approved privacy notice and form. Confirm the invitation email footer reaches the public form from a signed-out browser |
| **Pre-launch audit, client parts** (`frontend/docs/audits/PRE_LAUNCH_AUDIT_2026-11-13.md`) | Decided 14 November 2026: hide French from the language choice for the pilot. Show that paid tickets and plans are unavailable from `GET /payment-options` and `checkout.payment` before any form (F-09). Keep a checkout's idempotency key until the basket or the buyer's details change, so Back after paying returns the existing order instead of placing a second one; the API already does that for a repeated key (F-07). Send the interface language on account and invitation requests (F-08) |
| **Aveline's own photographs (C-34)** | Every placeholder photograph is third-party and not licensed to Aveline. The design launch gate stays until they are replaced ([design README](../frontend/docs/design/README.md)) |

### Money

These gates apply to paid launch. The free pilot keeps `PILOT_MODE=true` and live charges disabled.

| # | Blocker | Why |
|---|---|---|
| 1 | **No bank merchant account** | Ameriabank, Inecobank and IDBank each need a business account and, in practice, a visit. Nothing can be charged until one exists |
| 2 | **No adapter has run against a real sandbox** | The three gateways are written against published integrations and their field names are our best reading. They must be checked against the spec each bank sends |
| 3 | **Ameriabank certification not done** | Requires at least five successful completed REST payments in their test environment before production access is granted |
| 4 | **Immediate deposit charging needs provider verification** | Product approved charging the agreed deposit immediately. Verify one-step capture and settlement evidence with the selected bank. [Deposit decision](post-pilot/DECISIONS.md#round-8--deposit-amount-charge-and-pre-payment-holds) |
| 4b | **Three suspected field mismatches** | Ameriabank's `OrderID` may need to be an integer; ArCa may expect AMD in luma (× 100); Ameriabank's `OrderStatus` is read with ArCa's codes. Each must be confirmed against the bank's own specification — see PAYMENTS.md §6 |
| 4c | **Bank-lifetime and recovery acceptance** | Backend payment safety is built (23 November 2026): purchase links and registration claims commit before bank I/O; unknown/payable attempts block replacement; expired registered attempts remain reconciled; all associated captures are settled or compensated. Audited ADMIN recovery handles missing references/legacy associations. Before paid launch, accept actual provider lifetime, interrupted registration, late captures and refunds on the release host; deploy with reader floor 6 and exclude older writers. See [Payments](PAYMENTS.md#registration-recovery) |
| 5 | **Refunds never executed for real** | The claim-then-call ordering is tested against a fake gateway. It has never moved actual money |
| 5b | **Who sells a ticket, and how the host is paid** | Audit F-37, deferred by the user on 14 November 2026. Paid tickets settle into whichever account holds the merchant agreement; there is no payout or settlement model. Decide the seller, Aveline's fee, the payout schedule and the refund rule a buyer reads, then build or document it |
| 5c | **Client invoice presentation and non-tax email acceptance** | Backend non-tax subscription payment confirmation is built (23 November 2026) for the original initiating account and captured language, with dedupe, recovery and erasure checks. No historical-recipient inference. Verify deployed delivery and copy; the client still needs printing/download from existing invoice JSON. Fiscal-document requirements remain separate from this approved non-tax message. Renewal remains manual |

### Communication

| # | Blocker | Why |
|---|---|---|
| 6 | **A sending domain and its DNS** | Email is implemented over SMTP and refuses to boot in production without it, but no mail account, sending domain or SPF/DKIM/DMARC records exist. Without them mail is sent and then filed as spam, which looks like delivery and is not |
| 7 | **Real delivery feedback is not connected** | Persistent quotas and signed provider-neutral delivery/bounce/complaint handling are built. A native provider bridge is deferred by the user; sending, authentication and internal message correlation must still be proven against the chosen provider |
| 7b | **Telegram opt-in needs a staging bot rehearsal before activation** | Verify that an eligible invitation email carries a working single-use code, that reuse is refused, and that existing subscriptions still receive messages. [Telegram cutover plan](CLIENT_REMAINING_PRIORITY_PLAN.md#1-protect-guest-credentials-and-contact-preferences) |
| 6b | **Mail copy read by native readers** | Built 14 November 2026 (audit F-02, F-10): every template has Armenian, English and Russian, a message falls back to the event's language and then English, and the invitation and ticket emails say when and where. The Armenian and Russian are drafts; a native reader checks them before real guests. French has no mail copy |
| 6c | **A support mailbox that someone reads** | Every mail's `Reply-To` is `MAIL_REPLY_TO`, required at boot in production (decided 14 November 2026: Aveline support, never a host). Create the mailbox and name who answers it |
| 7c | **Telegram bot/domain setup and registration acceptance** | If enabling optional Telegram, the bot only reaches `POST /api/v1/webhooks/telegram` once Telegram is told to call it: run `setWebhook` with that public URL and `secret_token` set to `TELEGRAM_WEBHOOK_SECRET`, for the staging bot and again for the live one. The explicit `telegram-register` command is implemented; configure the bot/domain, run it and verify real callbacks on staging before 7b's rehearsal |

### Security and data

| # | Blocker | Why |
|---|---|---|
| 8 | **`JWT_SECRET` must be real** | The app refuses to boot in production without it, which is the guard — but it must be generated, stored in a secret manager, and rotatable |
| 9 | **`CORS_ORIGINS` must be set** | Also enforced at boot. An open CORS policy lets any site call the API with a user's credentials |
| 9a | **`PILOT_MODE` must be set** | Enforced at boot since 14 November 2026 (audit F-28): charges are refused only when it is `true`, so a deployment that dropped it would have charged. Set it to `false` only for the paid launch |
| 9b | **`PUBLIC_APP_URL` must be the client's real origin** | Enforced at boot. Guest links, account emails and the bank's return page are all built from it, and a payment `returnUrl` on any other origin is refused — so a wrong value breaks checkout rather than opening a redirect |
| 10 | **A verified off-host recovery destination** | Quiesced paired database/media capture, encrypted Restic upload and complete restoration tooling are built. An isolated round trip preserved a guest credential and original/variant media. Configure a real separate destination, install the timer/boot recovery units, verify remote restoration and missed-backup alerts |
| 11 | **A host and a domain** | The Docker/Compose profile wizard and release/promotion jobs are implemented. Local stack/worker/migration/backup rehearsals exist. Provision a real host, API/media DNS, public TLS and SMTP; configure GitHub environments, reviewers and verified SSH. See [release setup](../backend/docs/RELEASES.md). No live deployment has been performed |
| 12b | **An SMS provider** | The channel is built and inert. Choose a provider that reaches Armenian numbers, write its adapter (one class), and set `SMS_PROVIDER`. Until then guests with only a phone number are reported unreachable |
| 12 | **WhatsApp account and live acceptance** | Transport and signed/scoped receipt backend are built; no account/test number exists yet. Verify account/number/permissions, supported API version, approved four-language templates/consent, real subscription and send/receipt evidence using the [setup checklist](../backend/docs/WHATSAPP_SETUP.md). External approval can move the pilot date |
| 12c | **WhatsApp template-language coverage** | Checked 10 December 2026: Meta's [published supported template languages](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/supported-languages) omit Armenian (`hy`). `whatsapp.transport.ts` sends `message.locale` unchanged. Resolve the supported-language/channel policy and verify actual approved templates before enabling WhatsApp for Armenian-language invitations; seeded Armenian copy is not provider acceptance |
| 12d | **WhatsApp recipient eligibility and channel cost** | `guest-channels.service.ts` derives a WhatsApp address from an imported phone number with no recorded opt-in. `channel-preference.ts` prefers configured WhatsApp over email and requires recorded opt-in only for Telegram. Before activation, establish and enforce recipient permission/eligibility and approve the paid-channel preference; an imported number alone must not be treated as proof of consent. See the consent gate in [WhatsApp setup](../backend/docs/WHATSAPP_SETUP.md) |
| 13 | **GDPR identity verification is manual** | Requests are accepted, tracked against the one-month clock, and carried out — erasure anonymises, export assembles. But nothing verifies who is asking, so a human must do it before pressing fulfil. A scheduled sweep logs requests due within seven days and raises overdue ones to Sentry, so that alert reaches anyone only once `SENTRY_DSN` is set (#17) |
| 13b | **Name the first staff** | Built 13 November 2026: an admin grants and revokes `ADMIN` and `SUPPORT` through `/staff`, and the first admin is made on the host with `node scripts/ops.mjs staff-grant` ([deployment](../backend/docs/DEPLOYMENT.md)). Data requests (13), concierge work and access reviews are staff-only, so decide who the first admin and support staff are, have them register and verify, and grant them before the pilot. The client staff screens are built; operational grants and acceptance remain |
| 13c | **Load-test guest pages through the proxy and the renderer** | Fixed 13 November 2026: the client's rendering server now passes each visitor's address on (`X-Forwarded-For`), so the API limits each visitor rather than the server (docs/API.md, "Rate limits"). It has not run behind the real proxy, and the pilot load script calls the API directly. Run the load test through Caddy and the renderer, and confirm one address hitting its limit leaves other visitors' pages working |
| 13d | **No terms of service, and no consent at registration** | Only the privacy notice exists, as a marked placeholder. Decide with the lawyer whether the pilot needs terms and an accepted-at-registration record; if so, the text first, then a client page and a backend field |
| 13e | **Request logs keep addresses and browsers** | Audit F-29. Built 14 November 2026: sessions are deleted 30 days after they expire and forget their address and browser 30 days after sign-out; ten failed sign-ins in 15 minutes make an account wait; Sentry breadcrumbs are filtered, so the Telegram bot token never leaves. Still open: how long the host keeps request logs, which carry the same address and browser, and the client's refresh token in `localStorage` (FR-12) |

### Operations

| # | Blocker | Why |
|---|---|---|
| 14 | **Zero-downtime deploys** | The controller deliberately stops all writers for migration and quiesced capture. Schedule maintenance away from check-in; failover and zero-downtime rollout are not built |
| 15 | **Single-node everything** | Postgres, Redis, Mongo and Garage all run one instance with no failover. Replication factor is 1 |
| 16 | **Two dependency advisories accepted, not fixed** | Both reached only through code a request cannot touch — a Prisma config file we own, and Swagger, which is disabled in production. Each is fixed by a migration named in `backend/docs/DEPENDENCIES.md`: Prisma 7 needs a driver adapter, and NestJS 12 needs ESM |
| 17 | **No `SENTRY_DSN` configured** | Error reporting is wired and inert |
| 18 | **Migrations never run against production data** | Every migration is written to be backfill-safe, and none has been tested against a database with real volume |

---

## 2. Should be true, but would not stop a launch

| Item | Note |
|---|---|
| Orphan reclamation | Nothing deletes assets when an event is archived; usage only grows |
| Invitation expiry | Backend captures free 90 days after event end/start or plan lifetime; live guest checks and bounded monitored sweep built. Verify frontend expiry states, legacy review and actual-host sweep operation |
| CDN | Garage serves media directly |
| Shared rate limits | Limits are per account or per address, but counted in each instance's memory: a second API instance doubles them. `POST /privacy/requests` has only the general public limit |
| Asynchronous bounce reports | Signed provider-neutral delivery/bounce/complaint ingestion is built. Native provider/mailbox integration stays deferred by D30; it is not connected to real delivery events |
| Provider send-rate throttling | Persistent per-minute/daily budgets and sending concurrency are built. Configure them against the actual sender's limits and prove controlled sending; quota waits do not consume delivery attempts |
| Background export/seating completion | All seven CSV/PDF/XLSX exports and automatic seating use dedicated Postgres workers; frontend job integration and production worker rehearsal remain |
| Seating chart on paper | PDFs and A4 flat place cards are implemented and visually checked with synthetic data; verify the venue's physical printouts |
| Subscription renewal | Manual customer-confirmed renewal is built; a lapsed unpaid period charges nothing. Automatic card binding/dunning remain unbuilt |
| Invoice tax | `taxMinor` is always zero, so an invoice is not a tax document |
| Entitlement enforcement | Plans publish limits that nothing refuses an action against |
| Multiple organizations per account | Context/lifecycle backend is built; second-membership writes remain disabled and automatic migration retains the user-only index. Operator cutover and frontend acceptance remain |
| Structured log shipping | Logs are JSON in production and go nowhere |

---

## 3. What is genuinely ready

Worth stating, so the list above is read as scope rather than alarm.

- The domain model, with invariants enforced by the database rather than by
  convention alone
- Authentication, authorization and tenant scoping, tested at both outcomes
- Money movement that is exactly-once under concurrency — claim before acting,
  verified with concurrent transactions
- Ticket inventory that cannot oversell, verified with concurrent buyers
- Graceful degradation: Redis and MongoDB can both be down and the API still
  serves correct content
- 1,170+ tests across unit, integration and end-to-end
- Documentation that fails the build when it contradicts the code
- The core loop, end to end: create an event, design and publish the
  invitation, import a guest list, send it, collect RSVPs, seat the room,
  chase non-responders, run the door, thank whoever came

---

## 4. Rough order

1. **Decide the bank** and open the merchant account. It has the longest lead
   time and blocks everything commercial.
2. **A sending domain and its DNS records** (SPF, DKIM, DMARC). The mail transport itself is built.
   Without it the product cannot do its main job.
3. **Deploy somewhere**, with TLS, secrets and backups. Until this exists,
   nothing else can be verified under real conditions.
4. **The P0 items in [BACKLOG.md](BACKLOG.md)**, before the first real
   guest's data is held.
5. Everything in §2, as usage reveals which matters.


### Private snapshot worker gate

Before using snapshots in the pilot, configure the separate private bucket
and verify anonymous reads fail. Deploy the dedicated export worker, check its
heartbeat/failed queue state, exercise termination/lease recovery and a storage
outage, and prove expiry, event deletion and subject erasure clean up stored
bytes. See [worker runbook](../backend/docs/EXPORT_WORKER.md). Frontend adoption,
human review of translated headings and native spreadsheet/printing acceptance remain release
gates in the pilot plan. The separate seating worker is implemented; deploy it,
verify health and termination/lease recovery, and integrate its queued response.
See [seating operations](../backend/docs/SEATING_WORKER.md). PDF/XLSX backend rendering is implemented;
see [renderer acceptance](../backend/docs/EXPORT_RENDERERS.md).


### Guest acknowledgements and gallery gate

- [ ] Accept en/ru/fr/hy typed/drawn/representative flows, revised statements,
  attendee personal links before check-in, pending/error states and host moderation.
- [ ] Run the private media worker, verify its heartbeat/restart policy and
  768 MiB memory bound with maximum accepted images on the real host.
- [ ] Verify private originals/variants cannot be fetched through the public edge.
- [ ] Rehearse removal/DSAR/event deletion with interrupted workers and restore
  both pending media and cleanup tombstones from backup.

Backend contract and operational details are in
[GUEST_CONTRIBUTIONS.md](../backend/docs/GUEST_CONTRIBUTIONS.md). These gates remain
open until frontend and production evidence exists.

### Batch H acceptance on the pilot host

- Review `INVITATION_LEGACY_LIFETIME_REVIEW` counts before launch; old published
  invitations keep existing deadlines and must not be silently reassigned.
- Prove a warm cached guest page, RSVP, gallery/signature file and Telegram
  opt-in close at expiry while authorized host data/media remain readable.
  Move the event date and verify finite expiry/processing state rearm; reopening
  must not reset the captured clock.
- Monitor `invitations.maintain-access` (minute, 55-second lock) and revision
  ledger growth during Redis downtime. Recovery compacts bounded batches;
  request access checks do not depend on sweep availability.
- Repeat `npm run pilot:cache` as a local baseline, then the full production
  workload with TLS/proxy, analytics and writes. Report warm/cold/degraded
  percentiles separately. Rebuild/clear Redis when restoring older Postgres
  backups so cache revisions cannot collide with restored history.

F44 remains gated: no production renderer capability manifest is approved. Keep
new publication closed until actual frontend four-language/font/named palette/
inert preview and mobile/desktop visual acceptance. Private artwork slot activation
and event materialization need separate storage/privacy/worker acceptance; staging
sanitizer tests do not prove production object isolation or frontend rendering.


### First post-pilot wave — backend delivery is not activation

F38/F39/F44 backend slices are implemented; see [current status](post-pilot/execution/IMPLEMENTATION_STATUS.md).
Keep additional memberships, intake/support/conversion and new template features
behind their current gates until their separate acceptance is recorded. This
wave does not approve paid operation or implement later quotes, fiscal documents,
corporate contracts, vendor revenue, calendars or logistics.

- Organization activation needs compatible APIs/workers/maintenance readers and
  writers, old-runtime exclusion, reviewed cutover/restore/performance evidence
  and four-language per-tab client acceptance. No real uniqueness cutover is
  established by isolated test fixtures.
- Production intake needs retained intent keys, an independently preserved latest
  signed privacy journal/manifest, verified restore replay, retention/alert and
  owner-setup/outbox operation, frontend languages and operator acceptance.
  Accepted-owner account identity requires its own proof; a phone-only prospect
  binding does not prove account ownership.
- Authored template publication needs an actual reviewed deployed renderer
  capability, four-language/font/palette/variant/inert-preview visual acceptance,
  private artwork worker/storage proof and the compatible pinned-reader rollback
  floor. Synthetic capability fixtures establish backend behavior only.

Final combined backend verification is recorded by the integration owner; it
cannot replace these activation or existing pilot launch requirements.


## Free-pilot handoff — 12 December 2026

The pilot build scope is email plus optional Telegram, free operation with
`PILOT_MODE=true`, and the four bundled Noto fonts approved by the product owner.
CB-01/02/03/04 and built-in CB-09 implementation is now present; FR-165 has a
controller recovery path. See the deployment runbook for reader floor **6** and
fresh-install versus historical-erasure reconciliation requirements. CB-05 is
conditional on upgrading old mail copy; fresh installation uses current copy.
Paid-flow CB-06/07/08, optional SMS adapter work, and WhatsApp eligibility/language
activation remain outside this free-pilot scope and stay disabled.

Remaining release work includes provisioning/domain/DNS/secrets, external accounts,
sender authentication, verified off-host restoration and alerts, staging/actual-host
load and browser/phone journeys, approved privacy/content/imagery, native-language
review and a named operator/release approver. These are not implied complete by
local passing tests. Check the final verification report before treating code
implementation as accepted for real guests.


### Local verification of the free-pilot build

Checked on 12 December 2026: backend lint, docs, generated OpenAPI and build;
1,838 unit tests, 1,056 integration tests and 1,509 HTTP tests across 96 suites.
HTTP suites ran in bounded serial batches; the worker heartbeat suite was also
verified in a disposable container to avoid the host's file-watcher limit.
The frontend full verification passed 4,888 tests plus its production build and
bundle budgets. Chrome phone/desktop rehearsals passed 21 journeys (one
keyboard-only journey skipped on the phone), including named/custom palettes,
Noto fonts, reply-form contrast and photo-cover hover/focus contrast.

The disposable Compose drill verified all workers, literal private configuration,
encrypted local-repository download/checksums, fresh PostgreSQL/Garage recovery,
independent privacy-journal replay, an empty rebuilt Redis cache, preserved guest
credentials and matching media bytes. This establishes local implementation
behavior; the remote backup destination, real sender/bot, Safari/real camera,
production-host load and approved content/languages still need their own acceptance.
