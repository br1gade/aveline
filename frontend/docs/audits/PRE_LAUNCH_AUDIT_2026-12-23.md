# Pre-launch audit, 23 December 2026: load, races and services that stop answering

> **Status: findings.** Run on 23 December 2026 against `dev` at `04a9a9b`; the backend's code is `3fe376e`. The backend
> ran as built images with stores of its own, all removed afterwards. Only `frontend/` was changed: two client
> defects were fixed (§3), and the backend's findings are FR-201 to FR-208 in
> [BACKEND_REQUESTS.md](../BACKEND_REQUESTS.md).
>
> "Pilot" is the first real invitation sent on the free pilot. "Paid launch" is the first real charge. The
> [20 November audit](PRE_LAUNCH_AUDIT_2026-11-20.md) covered features, legal text and configuration; this one covers what
> happens when many people act at once, or a service is slow or silent.

## 1. Verdict

- **Pilot: no-go.** Two backend items must be fixed first:
  - **a rush on the last tickets stops the whole API** (FR-201). From 11 buyers at the deployment's setting, nobody may get a
    ticket, and every page waits up to 10 seconds. Two reads moved onto the order's own transaction cure it: tried in a
    scratch copy of the backend;
  - **the deployment gets 10 database connections**, where the tests and the docs use 20 (FR-202).

  Two more should be: FR-205 (a lost answer signs a host out everywhere) and the first part of FR-206 (reminders after a
  change of date). The open gates in [GOING_LIVE.md](../../../docs/GOING_LIVE.md) stand: hosting, mail, legal text, native readers.
- **Paid launch: no-go.** All of the above, and what was open in November: FR-186, FR-187, FR-189, FR-190, FR-194 and
  FR-195, the bank's own acceptance, and who the seller is (C-60). One client question is new (PQ-30, §5).

**No data was found wrong.** In every race, nothing was oversold, sold twice, charged twice or seated twice. The failures are of
availability: refused or slow, not incorrect.

## 2. What held up when run

| Checked | Result |
|---|---|
| The whole browser suite, payments on | Phone 95 and iPhone 95 passed with one failure each, the same one, fixed and its files run again (§3); desktop 113 passed |
| The suite as the pilot is deployed: `PILOT_MODE=true`, 10 connections, desktop, without the front page's tests | 73 passed, none failed. The 7 skipped need payments. No server error in any log |
| One order sent 10 times at once | One order |
| Pay for a plan pressed 6 times at once | One invoice, one payment |
| A promo code good for one, used by 8 at once | Used once |
| One ticket scanned by 10 phones at once | Admitted once |
| 10 guests seated at once at a table of 3 | 3 seated, 7 refused |
| One order cancelled 6 times at once | Its seats returned once |
| One household replying 20 times at once, and 30 views during 10 replies | All answered |
| One session refreshed 8 times at once | One new session, nobody signed out |
| 40 buyers at once with tickets to spare | All served within 0.9 s |
| Guest pages through the web server, 5 waves of 50 visitors | All served. Slowest 5% (p95): personal link 596 ms, event page 242 ms, price list 97 ms |
| Limits for each visitor through the web server | One address got 50 of 80 pages at once; ten others meanwhile got all of theirs |
| Capability tokens in the web server's log | None |
| `429`, `500` and `503` on a reply, an order and the door | Each says what to do, and the button works again |

## 3. Client defects, fixed

| Defect | Before | Now |
|---|---|---|
| **No time limit on API calls.** Only the door had one | With an API that accepts a call and never answers, a reply, an order, a new event and every signed-in tab waited for good. A server-rendered page was still waiting after 40 s, and 30 visitors who had left still held 30 requests open | Each ends in a message and a working button: reads after 20 s, writes after 60 s, pages from the server after 10 s. A second tab carries on once the first gives up. Visitors who leave hold nothing open ([ARCHITECTURE.md](../ARCHITECTURE.md) §4) |
| **A short category's link was narrower than 44 px** on a phone's event list ("audit": 39 px). The suite's own categories have long names, so it passed | Hard to press | At least 44 px, on event names in the lists too. The suite's events now carry a three-letter category |

The new message for a write that got no answer is a draft in Russian and Armenian, for the native readers (PD-9).

**Seen and not changed:** when the API refuses a visitor over the limit, or doesn't answer, a server-rendered page says "Please try again in a
moment", which is right, but with the HTTP status `500` rather than `429` or `503`. People read the same words; only monitoring and search
engines see the difference.

## 4. Backend findings

The rows hold the evidence, the lines and what is asked.

| Row | Finding | Evidence | Blocks |
|---|---|---|---|
| FR-201 | A rush on the last tickets, or a few promo codes in a crowd, stops the whole API | Run, repeated, and cured in a scratch copy | Pilot |
| FR-202 | 10 database connections deployed, 20 tested; and 20 for every process reaches Postgres's limit | Read | Pilot |
| FR-203 | A Postgres transaction waits for MongoDB on every personal-link view | Run, two pairs | No, but before the largest events |
| FR-204 | An overloaded database answers `500`, not "try again" | Run | No |
| FR-205 | A lost refresh answer signs the account out on every device | Run | Should precede the pilot |
| FR-206 | A postponed event skips reminders; one failing event stops the rest; an expired invitation can be announced | First part run | First part should precede the pilot |
| FR-207 | An erasure can't finish once MongoDB holds about 3 million views, and some failures aren't logged | Run; the log read | No |
| FR-208 | A stranger can use up someone's reset mails for a day; Redis may evict job locks and failed sign-in counts | Read | No |

### Load, against October's pass

The recorded pass is from 24 October, before FR-203's code was written. The same script was run again, one run at a time, for
October's backend (`99121d2`) and today's. Figures are p95 in milliseconds.

| Backend | Connections | MongoDB | Warm pages (target 50) | Mixed pages (200) | Replies (300) |
|---|---|---|---|---|---|
| October, two runs | 20 | healthy | 107, 81 | 115, 131 | 213, 283 |
| Today | 20 | healthy | 232 | 137 | 260 |
| Today, two runs | 10 | +100 ms | 77, 81 | 497, 631 | 772, 745 |
| Today without FR-203's transaction, two runs | 10 | +100 ms | 76, 82 | 205, 251 | 211, 298 |

- **No regression is shown with a healthy MongoDB.** October's code misses the warm target on this machine too, so that miss is the
  machine's. Two earlier runs of today's code, the same day, varied widely (replies 313 and 1,112 ms).
- **This machine can't certify the targets.** They need the real host.
- **At 10 connections with a healthy MongoDB,** one run of today's code took 376 ms on mixed pages and 415 ms on replies, both past their
  targets (FR-202).
- **An earlier pair with MongoDB slowed** pointed the same way with a smaller gap: mixed pages 882 against 694 ms, replies 1,098 against 828 ms.
- No request failed in any run: this script has no rush on the last tickets, which is why it never met FR-201.

## 5. Left open

Neither was decided on 23 December 2026. Both are kept in [DESIGN_DECISIONS.md](../design/DESIGN_DECISIONS.md) §5, and nothing changes meanwhile.

- **PQ-30, before the paid launch: checkout after "we can't tell whether your bank started this payment".** The page tells the buyer not to
  order again and turns the button off. After a reload the button is back. An unchanged order gets the first one again, by its key
  (read), but one changed letter places a second order with a second payment (run: two orders held).
- **PQ-31, before the first deployment: this report and FR-201 are in a public repository,** and say what makes the site stop answering.

## 6. November's requests

- **Still open in today's code:** FR-164, FR-167 to FR-172, FR-174, FR-175, FR-177, FR-178, FR-180 to FR-183, FR-185 to FR-187, FR-189,
  FR-190, FR-192, FR-194 and FR-195. For FR-185 only its first point was checked.
- **FR-166:** met on this machine, with a stand-in for Caddy. Open for the real one and the real host.
- **FR-193:** partly answered. A plan payment is now confirmed by email (`subscription-notifier.service.ts`, read, not run); tax is still
  0 and payouts aren't modelled.
- **Not checked again:** FR-173, FR-176, FR-179, FR-184.

## 7. Not tested

- Caddy itself, a real host, HTTPS and a real network. A small stand-in played the proxy.
- Real banks, a real mail provider, Telegram, WhatsApp, and a phone's camera at the door.
- The backend's own test suites, backups, restores and deployment scripts.
- Several API processes at once: one was run, as the deployment has.
- An order against the database rush from the browser: the races were sent straight to the API.
