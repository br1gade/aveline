# End-to-end and accessibility tests

Playwright drives the real client against a real, running backend. Nothing is mocked. Every test
makes its own data through the API as a host would (setup proposal §12): a fresh account at
`…@demo.test`, its organization, its events. Nothing depends on the seed.

## What the suite covers

| File | Journey |
|---|---|
| `account.spec.ts` | Registering and setting up the organization; signing out and back in; a new password from the emailed link; a page left open for one account, which goes to sign in once a reset link signs another in; two tabs refreshing one rotating session at once |
| `invitation-theme.spec.ts` | An invitation's light, dark and custom colours and its fonts; in each built-in palette, the guest's photo and name forms readable (axe) with their errors showing, and a button that answers a press; in the dark one, what became of the photos, a statement to sign, an error's buttons and a phone's reply bar too |
| `event-setup.spec.ts` | Creating an event, correcting it with a second language and its own side names (FR-96), a venue, publishing; a CSV import that names its refused rows |
| `guest-list.spec.ts` | A guest's actions under "More" pressed with the panel over the next household, and copying the personal link said beside the button (PD-213): the desktop panel was once cut off at its card's edge |
| `guest-reply.spec.ts` | A guest's personal link: replying for the household with a side, a meal and the hosts' statement, changing it, a reply in progress kept across a reload (PD-195), replies closed, the token kept to its own page; the generic link's HTML names no guest |
| `sending.spec.ts` | The invitation by email, its link opening the guest's page, the delivery on the guest list; a reminder held back for three days after an invitation; the link to share, offered once the event isn't private and opened by somebody signed out (PD-220) |
| `seating.spec.ts` | Tables and seating by hand; a table filled meanwhile from a second page (409); automatic seating by the worker; a venue's capacity refused below the guests already seated there (PD-219) |
| `exports.spec.ts` | The guest list as PDF, XLSX and CSV, made by the worker and downloaded |
| `tickets.spec.ts` | A listing card's date in the event's zone (FR-92); a free ticket to its order and door code; checkout kept across a reload (PD-152); the order page opened with no signal (PD-202), on a production build only; a paid one waiting at the bank, then answered paid (its tickets) and declined at the FAKE bank (FR-151) |
| `billing.spec.ts` | A paid plan put on sale through the development route (FR-154), chosen, then paid and declined at the FAKE bank (FR-151), each read by the return page |
| `door.spec.ts` | Checking in by name and undoing it; a ticket code admitted once; a walk-in |
| `vendors.spec.ts` | A vendor's brief in the vendor's language with the event's words marked in the event's (FR-104), and closed when paused |
| `suppressions.spec.ts` | A spaced phone stored compact, and the same number typed another way known as listed (FR-99); a guest's own link, which stops the emails only once pressed, and stays out of storage and the console (PD-210) |
| `staff.spec.ts` | Every page of Aveline's own staff, opened by an administrator in every language and refused to an ordinary host. Changes nothing. Needs an administrator ("Staff pages", below) |
| `a11y.spec.ts` | Twenty-one guest, public and app pages in hy, ru and en (French is not offered for the pilot): axe (WCAG 2.2 AA; serious and critical fail), 44 px targets on a phone, no sideways scroll, `<html lang>`, no raw translation key |
| `landing.spec.ts` | The front page's riffle (PD-218), held where the drawn invitation goes behind: clear of every other card, the page not widened, the hero's words uncovered and the caption showing, in hy, ru and en at 767, 768, 1024 and 1440 px on the desktop project; the caption with reduced motion. Needs only the client, not the backend |
| `landing-story.spec.ts` | The front page's scroll story (PD-218), in what only a browser shows: each act played by the window's scroll and rewound exactly; the kitchen's and the day's paper never past the picture's sides, every act's inside it at rest, the page never widened; each act's words on their paper in hy, ru and en, and at 1440 px on the desktop project (it found an Armenian vendor's name running past its tab in WebKit); a phone's stage showing counts in place of names; the replies' count never under a card; each act's length, the seating act the longest; the still story under reduced motion. The pictures' geometry is proved by the acts' unit tests (`act-*.test.ts`). Needs only the client, not the backend |
| `ssr.spec.ts` | An event page's title, Open Graph and robots rule in its server HTML; the capability links' `no-referrer`, `private, no-store` and `noindex` headers, and no token in their HTML |

Each test runs three times: on a 360 px touch phone in Chrome, on a 390 px iPhone in WebKit
(Safari's engine), and at 1280 px in Chrome. WebKit is downloaded once per machine with
`npx playwright install webkit`; one project alone runs with `--project=phone`, `iphone` or
`desktop`. Don't run the three at the same time: the API takes 100 refreshes a minute from one
address, and past that a signed-in page shows its error page. A test also fails on any console
error, apart from the browser's own line for a request the test expects to be refused.

## The stack it needs

The backend in development mode, as its README sets it up:
- `NODE_ENV=development`, for the FAKE bank;
- `npm run start:dev`;
- `start:export-worker` and `start:seating-worker`, after a build;
- the stores from `npm run db:up`, Mailpit included;
- `seed:production`, for the templates and plans.

The suite uses two of the backend's development-only routes, which answer 404 anywhere else
(docs/API.md §9, "Development-only behaviour"): `POST /api/v1/development/outbox/send`, so mail is sent at once
rather than at the next minute (FR-152), and `POST /api/v1/development/plans/:planKey/offer`, which
puts a plan on sale, as the seed leaves every paid plan off (FR-154). `support/stack.ts` asks once
which kind of stack it is.

The client is either:
- the dev server, which the config starts itself on 5173 when `E2E_BASE_URL` is unset; or
- any client already running, named by `E2E_BASE_URL`.

Whatever already answers on that address is reused, so before any test the suite checks that it is
Aveline (`support/global-setup.ts`): another project's dev server on 5173 fails the run at once,
rather than every test (audit 20 Nov, A4-10).

The backend's `PUBLIC_APP_URL` must name the same client, as it builds every emailed link and the
bank's return address from it.

| Variable | Default | Is |
|---|---|---|
| `E2E_BASE_URL` | `http://localhost:5173`, started by the config | The client |
| `E2E_API_ORIGIN` | the client's own origin | Where `/api/v1` answers; the client proxies it in development, Caddy in production |
| `E2E_MAILPIT_URL` | `http://localhost:8025` | Mailpit, for the tests that read mail |
| `E2E_STAFF_EMAIL`, `E2E_STAFF_PASSWORD` | unset | One of Aveline's administrators on this stack ("Staff pages", below) |
| `E2E_TRACE` | unset | `1` keeps a trace and a screenshot of a failure (see below) |

```bash
E2E_BASE_URL=http://localhost:5199 npm run test:e2e          # everything, on all three
npx playwright test door.spec.ts --project=phone              # one file, one project
```

## Staff pages

No request makes an administrator (FR-157), so one is made by hand, once per database:
1. Register an account in the client, sign in, and ask for the confirmation email from the banner.
2. Open the link in it, from Mailpit: an unconfirmed address is refused.
3. In `backend/`, after a build: `node dist/staff-roles.js grant <email> ADMIN`.

Name it in `E2E_STAFF_EMAIL` and `E2E_STAFF_PASSWORD`, in the shell and never in a file that is committed.

## What is skipped, and why

- **No administrator named:** the staff pages opened by one say so and skip; their refusal to a host still runs.
- **No Mailpit:** the tests that read mail say so and skip.
- **The worker isn't running:** automatic seating and exports wait 60 s and fail, rather than pass without it.
- **A paid ticket or plan:**
  - under `PILOT_MODE` (`GET /payment-options` says no) no paid ticket can be made, so the tests that pay skip, and the ticket form's free-only price and billing's "After the free pilot" are checked instead;
  - on a development stack, the FAKE bank's return waits, then its `fake-bank` route answers for the payer, paid or declined (FR-151), and the plan is first put on sale (FR-154).
- **The dev server:** the tickets page's offline reload skips, as its modules aren't kept; run it against a production build (`npm run build && npm start`, or the image) behind one origin. The bank comes from the API's `/payment-options`, so a production build pays where the backend says.
- **Staging, or any stack that runs as production:** it has no FAKE bank and no development routes, so the paid ticket and plan tests skip and say so; pay at the bank's own test environment by hand. Billing's pilot line is still checked there; only the plan's own "After the free pilot" needs a plan put on sale. Mail is read after the outbox's minute, so those tests are marked slow there.
- **How "development" is told:** only a 404 from the outbox route means a stack without development routes. Any other answer, or none, fails the run as a broken stack instead of skipping as if it were staging.

## Tokens

The journeys handle real capability tokens: guests', buyers' and vendors'. None may reach a log, a
committed file or a screenshot (frontend/CLAUDE.md §4). So:
- no trace or screenshot is kept unless `E2E_TRACE=1`, and what it keeps stays in the ignored `test-results/`;
- a test's name never holds a token;
- the suite's own checks name a page with its token redacted (`src/lib/capability-links`).

Playwright's own message for a failed navigation or address check can still print a page's full
address. Those tokens belong to throwaway test data on the local stack, but treat a failed run's
output and `test-results/` as private all the same: don't paste them into an issue or a chat.
