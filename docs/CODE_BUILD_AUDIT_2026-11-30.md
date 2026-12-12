# Code and build readiness audit — 30 November 2026

## Verdict and scope

**A controlled demo is supported. A real-user free pilot and paid live launch
are not yet approved: application defects remain in addition to configuration,
external acceptance and business decisions.** Passing normal verification does
not exercise every failure or concurrency path below.

Audited candidate: `dev` at `3c26249b90fddce7ea3df68b625864f6ac66baf8`.
`main` remains at `1c4a48470d1ccf025dd18dccb0e53ae4ab05fe63`; the backend trees
are identical. The newer client billing refinement is not yet on `main`.
All eight `origin/frontend/*` branches are already ancestors of the candidate.
This audit changes documentation only; it does not implement fixes, promote
branches, publish images, deploy or contact a provider.

| Target | Code/build verdict | Boundary |
|---|---|---|
| Controlled demo | Suitable, subject to fresh gate completion below | Synthetic accounts, recipients and data; no live money. Palette/font limitations and unbuilt features must be represented accurately |
| Free pilot with real guests | Not ready | CB-01, CB-02 and CB-03 need fixes; release and renderer gates also need closure. `PILOT_MODE=true` prevents charges, not these defects |
| Live free operation | Not ready | Same real-user code, privacy and operational requirements as the pilot |
| Paid live launch | Not ready | Adds CB-06, CB-07 and CB-08, provider acceptance and commercial/fiscal decisions |
| Complete post-pilot product | Not implemented | Packages/add-ons, quotes/deposit bookings, vendor accounting, calendars and logistics remain separate roadmap scope |

Severity: **High** blocks the affected real-user or paid scope. **Medium** is a
release-policy, user-flow or conditional rollout gap. **Low** is a conditional
operator-hardening gap, not a public runtime exploit.

## 1. Code — backend and build automation

| ID / severity | Confirmed behavior and evidence | Required outcome / affected scope |
|---|---|---|
| **CB-02 — High — FR-162** | Repeated password-reset requests issue fresh tokens and queued mail without recipient/window dedupe or cap: [account service](../backend/src/infra/auth/account.service.ts#L188). The public route has only the general throttle. Account mail has higher priority than invitations and shares their default daily budget | Limit/dedupe account mail, reject superseded-token deliveries and preserve invitation capacity. Blocks real-user free and paid operation |
| **CB-03 — High — FR-163** | Ordinary email erasure is marked complete inside the transaction before one-shot file/Mongo cleanup: [privacy service](../backend/src/modules/privacy/privacy.service.ts#L330). File failures are settled without durable retry; [audit erasure](../backend/src/infra/audit/audit.service.ts#L85) and [analytics erasure](../backend/src/infra/analytics/analytics.service.ts#L71) swallow Mongo errors. Completed requests cannot be fulfilled again | Durable, retryable external cleanup with truthful completion state. Existing private-media tombstones do not cover Mongo or legacy signature files. Blocks real-user free and paid operation |
| **CB-04 — Medium** | [Release publishing](../.github/workflows/release.yml#L39) depends on backend checks only. The [web Dockerfile](../frontend/Dockerfile#L29) builds without running frontend verification | Require frontend verification for the exact published revision. This is a release-policy gap; the current candidate's [separate frontend CI passed](https://github.com/br1gade/aveline/actions/runs/46054431501) |
| **CB-05 — Medium — FR-164** | [Production seed](../backend/src/seed-production.ts#L230) uses `fill`; [copy synchronization](../backend/src/seed/message-copy-sync.ts#L25) never updates existing rows in that mode | Provide reviewed, baseline-aware platform-copy upgrades that preserve operator edits. Existing installations seeded before corrected copy are affected; a genuinely fresh installation is not |
| **CB-06 — High — FR-189** | A timed-out refund correctly retains its claim and `Refund.PENDING`: [payment service](../backend/src/modules/payments/payments.service.ts#L329). No audited command/route/sweep records later authoritative bank success/refusal. Ordinary confirm skips the already-refunded payment | Add evidence-based settlement/release and dependent ticket/subscription recovery. Keeping an unknown claim held is correct; automatically retrying or releasing it is not the proposed fix. Blocks paid live operation |
| **CB-07 — High — FR-190** | [Payment events](../backend/src/modules/payments/payments.service.ts#L537) persist raw provider objects using [verbatim serialization](../backend/src/modules/payments/payments.service.ts#L614). Subject export/erasure does not handle those payloads | Minimize/allowlist provider evidence and implement the appropriate subject lifecycle. Arbitrary-field persistence is verified; actual bank personal/card data was not observed. Blocks paid activation without this review/fix |
| **CB-10 — Low — conditional** | [Staff commands](../backend/scripts/ops.mjs#L24) omit the production digest guard used by backup/journal maintenance. Before a recorded deployment, [Compose](../backend/docker-compose.prod.yml#L73) can select `aveline-api:latest` | Apply reviewed-image validation to staff maintenance. Reproduced with a synthetic profile and fake Docker executable; no real staff grant occurred. Operator-only edge case, not a normal green-release runtime blocker |

FR-162/163/164/189/190 were already present in the client request register but
missing from the shared release checklist. Their omission did not establish
that they were fixed.

## 2. Code — client

| ID / severity | Confirmed behavior and evidence | Required outcome / affected scope |
|---|---|---|
| **CB-01 — High** | A delayed successful [refresh](../frontend/src/api/session/refresh.ts#L32) saves its pair after [logout or a replacement login](../frontend/src/api/session/browser-session.ts#L106). Normal backend logout revokes only the submitted token, so an already-rotated successor can remain valid | Fence stale refresh responses against session changes and coordinate refresh/logout across tabs. Actual-module reproductions restore the old session after both logout and replacement login. Blocks real-user pilot/live |
| **CB-08 — Medium** | After a retry returns payment uncertainty or no bank URL, [PayAgain](../frontend/src/features/billing/components/billing-return-page.tsx#L44) becomes enabled beside “don't pay again”; plan selection has the same lifecycle issue | Suppress further payment initiation for uncertain outcomes and keep the support path. An added assertion in the existing real-component scenario fails; a control passes. Backend replacement guards remain intact; no duplicate-charge claim is made. Paid-flow gate |
| **CB-09 — Medium — conditional** | [Palette rendering](../frontend/src/features/invitation-renderer/theme.ts#L2) substitutes Bordeaux and ignores custom colors. The guest renderer uses fixed font styles despite stored theme choices; the editor warns these choices are saved only | Implement the agreed rendering or obtain written pilot acceptance of the limitation as required by the design gate. No approved exception is established here. Layout variants do exist; the older blanket claim that all layouts are ignored is incorrect. New authored-template publication remains separately gated |

Printable/downloadable invoices remain a client implementation dependency for
the agreed paid-launch scope after the fiscal-document decision. Approved
privacy/terms text may require further implementation when supplied. These are
conditional feature dependencies, not defects inferred from configuration.

## 3. Hosting and configuration

These are separate from CB-01–10:

- Real host and canonical origins, DNS/TLS, production secrets, build-time
  support contacts, SMTP configuration, first staff grants and all required workers.
- Reader floor **5**, exclusion of every old writer before migration,
  production seed and compatible rollback/restore handling.
- Real off-host recovery destination, installed timers/boot recovery,
  retention, monitoring and alert destinations.
- Keep paid charging and post-pilot membership/intake/template activation
  gates closed until their own acceptance is recorded.

See [deployment](../backend/docs/DEPLOYMENT.md), [releases](../backend/docs/RELEASES.md)
and [remaining tasks](TODO.md). Missing host inputs are not counted as code defects.

## 4. External accounts and acceptance

- Real mail sender/domain authentication, delivery evidence and provider limits;
  approved/working WhatsApp or Telegram setup for channels actually enabled.
- Staging complete journeys, actual-host load through TLS/proxy/SSR, private
  storage and worker recovery, remote restoration, physical phones/QR,
  native-language review and representative spreadsheet/printed outputs.
- For paid launch: merchant account, actual bank specification/sandbox,
  certification and real registration/capture/refund/lifetime rehearsals.
  Local fake-bank success does not certify provider field mappings.
- Replace placeholder photographs with owned/licensed content and complete
  design acceptance.

## 5. Business and legal decisions

- Approve the privacy notice/data-request wording; decide whether registration
  terms and acceptance records are required before implementing that condition.
- Decide fiscal-document rules, ticket seller, host payouts/refund terms and
  approve payment-email wording. No tax rules are inferred by this audit.
- Name operators/release approvers and approve recovery objectives and
  maintenance windows.

Published plan limits are explicitly unenforced for the pilot. Enforcing them
becomes code work if the paid offer promises enforced quotas. Automatic
card-bound renewal/dunning is not part of the delivered manual-renewal release.
Optional roadmap work must be scoped before calling it a launch blocker.

## Verification and limits

Fresh verification is pinned to the candidate above, not to these audit-only
documentation edits:

| Evidence | Result |
|---|---|
| Frontend generation, formatting, typecheck, lint, tests, production build and budgets | Passed: **4,879 tests / 274 files** |
| Hosted checks for the audited candidate, observed 30 November | [Backend passed](https://github.com/br1gade/aveline/actions/runs/46054431535); [frontend passed](https://github.com/br1gade/aveline/actions/runs/46054431501). These are previous hosted runs of the same commit, independent of the fresh local audit |
| Backend full local gate | In progress: quality and production-container rehearsals passed; integration and HTTP running |
| Production-container evidence | TLS/privacy, fresh/redeployment, workers, pilot API journey and encrypted restore passed |
| Built-client / real-backend browser journeys | In progress in a separate disposable stack |
| Session lifecycle probe | Actual module reproduces stale-session restoration after logout and account replacement |
| Backend actual-module probes | Reproduced reset-message amplification, unchanged old copy under production fill, and unknown refund remaining pending after confirm |
| Uncertain-payment component probe | One expected failing assertion and one control pass; not part of the normal passing test count |
| Staff-image probe | Synthetic profile permits floating-image fallback; backup control correctly refuses it |

Existing erasure coverage tests swallowed Mongo failures and successful cleanup
separately; it does not prove durable eventual cleanup after an outage. The
current green suites do not cover the reproduced refresh/logout overlap or
require payment initiation to disappear after an uncertain retry.

Raw probe logs and synthetic credentials stay in ignored local evidence and
are not public artifacts. No real provider, production host, real-data migration
or live charge was exercised. Real-host and human acceptance remain open even
when local functional verification succeeds.
