# Aveline design: where things stand

> **Status: snapshot, kept current.** Written on 18 October 2026.
>
> Start here. This file says what exists, what is decided, what is only a working default, and
> what must be answered before launch. The detail lives in the files it links to.

## 1. The state in brief

- **The brand brief is confirmed** by the designer (12 October 2026).
- **A complete design proposal exists:**
  - the guest invitation concept;
  - a written design system and its artifact on claude.ai;
  - 17 artboards;
  - a register of the placeholder photographs.
- **A visual review ran on 13 October:** 36 findings and 23 fixes. Three findings were corrected
  on 18 October, and all nine frontend-owned fixes were applied that day. The other fourteen wait
  for their owners.
- **The designer, product and the backend developer cannot answer for now.** Every open question
  therefore has a **provisional default** to build on. The defaults are cheap to reverse and kept
  apart from the decisions.
- **The frontend is being built** (from 18 October): the setup, the design tokens in code and the
  guest invitation with its reply flow exist, committed on `frontend/guest-invitation`. Since 23
  October the account pages and the app's first screens exist too, undesigned, on PD-39 and
  PD-40, and so do creating, opening and correcting an event, on PD-42 and PD-43. Since 24
  October an event's guest list and its import exist too, on PD-44 and PD-45, and since 25
  October its venues and its invitation's publishing and sending, on PD-46 to PD-49. On 28
  October the frontend followed the backend's `eb77cd4`: answering per venue, agreeing to the
  hosts' statements, typed or drawn, and changing how guests answer, on PD-50 to PD-55. French
  joined as the fourth interface language by the frontend lead's decision C-23 (kept, not offered,
  for the pilot since 16 November, C-58). On 29 October
  the invitation designer followed: the template and look, the sections, the questions, photos
  and music, and a preview through the guest page's renderer, on PD-56 to PD-62. The same day,
  pilot Milestone G: guests share photos from their personal page and correct their own name,
  and the hosts moderate the photos and read who agreed to their statements, on PD-63 to PD-66.
  On 30 October, seating (pilot Milestones B and E): tables per venue, seating by hand and
  automatically, showing guests their tables, the guest's own table on the personal card, and on
  the guest list the seats declines freed and each guest's answer history, on PD-67 to PD-72.
  The same day, pilot Milestone D: exports of the seven kinds in PDF, spreadsheet and CSV, made in
  the background, followed, downloaded while signed in and made again, on PD-73 to PD-77.
  On 31 October and 2 November, pilot Milestone C, on PD-78 to PD-89; on 3 November, the door, on
  PD-90 to PD-94, and the pilot's gaps: reminders and thanks, the event's team, the venue directory,
  public listing cards and delivery receipts, on PD-95 to PD-105. From 3 November, the running
  order, recording answers, archiving, who must not be contacted, promo codes, vendors and their
  briefs, on PD-106 to PD-125; on 4 November, billing and the organizer's gaps, on PD-126 to PD-143, and the last screens the backend allows, on PD-144 to PD-152; on 5 November,
  previewing unsaved edits, organization settings, an event's activity and the data-request form, on
  PD-153 to PD-163, the essentials for Aveline's own staff, on PD-164 to PD-170, a ticket's QR code and the door's scanner, on PD-171 to PD-174, access reviews, on PD-175 and PD-176, and telling guests about any change, on PD-177; on 6 November, after product answered every question (C-28 to C-54), the Help page and support contacts, "Add to calendar" and drink and song starting off, on PD-178 to PD-182; on 9 November, the backend team's seats and zones, reviewed and fixed, on PD-183 to PD-186, and the owner's decisions confirmed (C-55 to C-57).
  See [ARCHITECTURE.md](../ARCHITECTURE.md).

## 2. This folder

| File | Holds |
|---|---|
| [README.md](README.md) | This snapshot: the state, the artifacts, the launch gates |
| [BRAND_BRIEF.md](BRAND_BRIEF.md) | The designer's brief, and verified facts about the logo, colours and fonts. **Confirmed only** |
| [DESIGN_DECISIONS.md](DESIGN_DECISIONS.md) | The register, with each kind kept apart: confirmed decisions, recommendations, assumptions, open questions and **provisional defaults** |
| [DESIGN_REVIEW.md](DESIGN_REVIEW.md) | The 13 October review: findings, fixes and their status, reply-state coverage |
| [GUEST_INVITATION.md](GUEST_INVITATION.md) | The guest invitation concept, drawn against the real API contract |
| [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) | Tokens, typography, layout, components, states and accessibility |
| [REFERENCE_ANALYSIS.md](REFERENCE_ANALYSIS.md) | What the two reference websites do, in our own words and without naming them, and what we take from them |
| [PLACEHOLDER_IMAGES.md](PLACEHOLDER_IMAGES.md) | Every third-party photograph used in the mockups, and what replaces it; the front page's five empty places for Aveline's own photographs (SL-01 to SL-05) |
| `research/` | **Local only, never committed** (the root `.gitignore` ignores it). Which sites the references are, and where each placeholder photograph came from. The repository keeps them anonymous |
| [assets/aveline-events-logo.png](assets/aveline-events-logo.png) | The logo, exactly as supplied |

## 3. The artifacts

All three are **private** on claude.ai: only their owner can open them until they are shared from
the page's Share menu. Share the canvas only within the team while it holds placeholder
photographs.

| Artifact | What it holds | Versions |
|---|---|---|
| [**Aveline Events**](https://claude.ai/artifact/6qY7NZvDFBmnF4XnKeDawo), design system | The brand book, `tokens.json` (Ivory and Bordeaux themes), 21 component previews with guidelines, the cover, the logo | First published on 13 October as `1791837143-7e7e`; an automatic save `1792311699-2b48` (AS-12). 18 October: `1792313839-12ae` (review fixes 4, 16, 19 and 23). **Current: `1792315900-1f30`** (the token `error-ink-hover`; `tokens.json` identical to `frontend/src/styles/tokens.json`) |
| [**Aveline Guest Invitation**](https://claude.ai/artifact/1UPc5z5stPwZNc5ntdU5s8), design canvas | 17 artboards ([GUEST_INVITATION §14](GUEST_INVITATION.md#14-the-artboards)), the design system's tokens, two notes, and the placeholder photographs | Published on 13 October as `1791838055-6cae`; an automatic save `1792311698-0d0b` (AS-12). 18 October: `1792313766-046c` (review fixes 1, 4, 8, 11, 16, 18 and 19; three rows moved down 300 px). **Current: `1792316472-b27f`** (fix 22: every board reads `tokens.css`, a copy of the app's generated file) |
| [**Aveline Design Review**](https://claude.ai/artifact/XGY21GRtMK6JFueWda51YM), page | The 13 October review as first published. No photographs | `1791906128-e0d4`. A snapshot: [DESIGN_REVIEW.md](DESIGN_REVIEW.md) supersedes it and corrects three findings |

**The specs are the written source of truth** for rules and behaviour. Token **values** now live
in `frontend/src/styles/tokens.json` and its generated `tokens.css`
([DESIGN_SYSTEM §13](DESIGN_SYSTEM.md#13-where-the-system-lives)). Where an artifact disagrees
with them, the spec and the code govern and the difference is a review finding
([DESIGN_DECISIONS §1.1](DESIGN_DECISIONS.md#11-while-questions-are-open), rule 4).

## 4. What is settled and what is not

| Kind | IDs | Where | State on 18 October |
|---|---|---|---|
| **Confirmed** | C-1 to C-62 (C-58 supersedes C-23 for the pilot) | [DESIGN_DECISIONS §2](DESIGN_DECISIONS.md#2-confirmed) | Binding. C-21 and C-22 were verified in the backend code on 18 October. C-23, French without a native reading or French screens, was decided by the frontend lead on 29 October |
| **Recommendations** | R-1 to R-33 | [DESIGN_DECISIONS §3](DESIGN_DECISIONS.md#3-recommendations) | R-24 and R-31 accepted, R-32 declined, on 6 November (C-31 to C-33); the rest proposed |
| **Assumptions** | AS-1 to AS-12 | [DESIGN_DECISIONS §4](DESIGN_DECISIONS.md#4-assumptions) | Unverified |
| **Open questions** | DQ-1 to DQ-79 (designer), PQ-1 to PQ-29 (product and the frontend lead, all answered), BQ-1 to BQ-11 (backend) | [DESIGN_DECISIONS §5](DESIGN_DECISIONS.md#5-unresolved-questions) | 86 open. Every product question is answered: PQ-13 and PQ-28 on 5 November (C-25, C-24), the other 27 on 6 November (C-28 to C-54), when DQ-70 and DQ-71 were added; DQ-72 and DQ-73 on 9 November, DQ-74 to DQ-76 on 10 November, DQ-77 on 6 December, for the front page, DQ-78 and DQ-79 on 23 December, for the page that stops a host's emails and two forms on a dark palette. The review's Q10 was answered by the code (C-21); BQ-4, BQ-5, BQ-8 and BQ-9 by the backend on 23 October. DQ-13, DQ-14, DQ-15, PQ-10 and PQ-11 were added that day, DQ-16 on 24 October, DQ-17 on 25 October, DQ-18 and DQ-19 on 28 October, DQ-20 and DQ-21 on 29 October, DQ-22 and DQ-23 on 30 October, DQ-24 and PQ-12 and PQ-13 on 31 October, DQ-25 on 2 November, DQ-26, DQ-27 to DQ-31, PQ-14 and PQ-15 on 3 November, and DQ-32 to DQ-60 and PQ-16 to PQ-24 between then and 5 November, when DQ-61 to DQ-69 and PQ-25 to PQ-29 were added |
| **Provisional defaults** | PD-1 to PD-221 | [DESIGN_DECISIONS §6](DESIGN_DECISIONS.md#6-provisional-defaults) | What to build on while the questions stay open. PD-13 closed on 18 October; PD-15, PD-16, PD-22 and PD-23 on 23 October, when the backend answered BQ-4, BQ-9, BQ-8 and BQ-5. PD-44 and PD-45 were added on 24 October, PD-46 to PD-49 on 25 October, PD-50 to PD-55 on 28 October, when the backend allowed signature questions again and PD-52 took PD-23's place, PD-56 to PD-62 on 29 October, for the invitation designer, and PD-63 to PD-66 the same day, for guests' photos, names and agreements, PD-67 to PD-72 on 30 October, for seating, and PD-73 to PD-77 the same day, for exports, PD-78 to PD-83 on 31 October, for buyers, PD-84 to PD-89 on 2 November, for the hosts' ticket sales, and PD-90 to PD-105 on 3 November, for the door and the pilot's gaps. PD-213 to PD-215 were added on 21 November 2026, for copying a guest's personal link, checkout failing closed and zone names in sentences. On 25 November 2026 PD-212 was withdrawn, as plans carry their own words per language (FR-110), and PD-216 was added, for a payment only staff can settle; it was withdrawn on 26 November, when both payment `502`s gained codes (FR-199). PD-217 was added on 27 November 2026, for renewing a plan by hand (FR-110 e), and PD-218 on 6 December 2026, for the front page for hosts, and PD-219 to PD-221 on 23 December 2026, for a venue's seated capacity, one link to share, and forms on a palette's own surface |
| **Review findings** | VR-01 to VR-36; 23 fixes | [DESIGN_REVIEW.md](DESIGN_REVIEW.md) | 9 fixes done; 11 findings fixed and 1 partly; the rest open |

**How to tell them apart in practice:** a statement backed by a C- item is a decision. One backed
by a PD- item is a choice made so work can continue, and it will be revisited. Anything else in
the specs is a recommendation.

## 5. What can continue, and what waits

**Can continue on the defaults:**

- **Drawing** the missing states and sizes, following PD-37.
- **Building,** in progress since 18 October: the setup, the tokens, the components, the
  invitation renderer, the guest routes and the reply flow exist in `frontend/src/` (22 October),
  on the provisional defaults, and the account pages and the app's first screens since 23
  October, on PD-39 and PD-40. Creating, opening and correcting an event followed the same day,
  on PD-42 and PD-43, the guest list with its import on 24 October, on PD-44 and PD-45, and the
  venues, publishing and sending on 25 October, on PD-46 to PD-49. On 28 October, the backend's
  `eb77cd4`, on PD-50 to PD-55. On 29 October, the invitation designer, on PD-56 to PD-62, and
  guests' photos, names and agreements, on PD-63 to PD-66. On 30 October, seating, on PD-67 to
  PD-72, and exports, on PD-73 to PD-77. Tickets and the door followed, on PD-78 to PD-94, and on
  3 November the pilot's gaps, on PD-95 to PD-105, and everything since, on PD-106 to PD-210 (PD-182 withdrawn on 9 November, PD-179 on 11 November, PD-104 on 12 November; PD-195 to PD-199, a reply kept across a reload, the public pages' links, Armenian in capitals, the overview's groups and the desktop layout, on 14 November after the pre-launch audit; PD-200 to PD-202, staff accounts, the seat grid and the tickets with no signal, on 15 November). Since 12 November the end-to-end and accessibility tests run against the backend's development stack.
- **Keeping the registers current** as answers arrive (rule 7).

**Waits for its owner:**

- **The designer's fixes and decisions** (DQ-1 to DQ-79). Until then, work follows PD-1 to PD-14,
  PD-27 to PD-39, PD-41, PD-42, PD-44 to PD-48 and PD-50 to PD-210, but for PD-104, PD-179 and PD-182,
  PD-218, the front page, and PD-219 to PD-221, a venue's capacity, the link to share and forms on a
  palette's own surface.
- **Product decisions:** none waits. All 29 are answered (C-24, C-25, C-28 to C-54); what they need from the
  backend is in BACKEND_REQUESTS (FR-107, FR-109, FR-134 to FR-136).
- **Backend changes** (BQ-1 to BQ-3, BQ-6, BQ-7, BQ-10, BQ-11), on PD-21 and PD-24 to PD-26.
  PD-22 and PD-23 closed on 23 October. The publish blockers' codes (FR-32), on PD-49; the codes
  for the guest, venue, expired-send and seat refusals (FR-28), on the text stand-ins in PD-54, PD-55
  and PD-69; seating a household in one request (FR-53), on PD-69's stand-in; codes for the export
  refusals (FR-58), on PD-76's reading of the client's own state; which export kinds carry contacts
  (FR-60), on PD-74's stand-in; who a reminder or a thank-you would reach (FR-84), on PD-96's stand-in.
  - The frontend never changes backend code.
  - A need becomes a backend question, not a lasting workaround
    ([DESIGN_DECISIONS §1.1](DESIGN_DECISIONS.md#11-while-questions-are-open), rule 5).

## 6. Launch gates

A default can carry development and review. It cannot carry a real guest. Before the first real
invitation is sent:

| Gate | Why | Register |
|---|---|---|
| Every placeholder photograph is replaced, with Aveline's own (C-34), and the front page's five places hold Aveline's licensed photographs | Third-party images, not licensed to Aveline; empty places on the page every host sees first | C-10, C-34, [PLACEHOLDER_IMAGES.md](PLACEHOLDER_IMAGES.md) (SL-01 to SL-05), PD-218 |
| Native readers have checked the Armenian and Russian copy | Every string in both languages is a draft. French is not gated: it is not offered for the pilot (C-58) | DQ-9, PD-9 |
| The designer has approved or corrected the visual system, the account, event, guest-list, venue, invitation and attendance pages, the reply form's venues and agreements, the invitation designer, guests' photos, names and agreements, the seating and the guest's table, the exports, the buyer's pages (the event, checkout, the order) with agreeing before the door, the hosts' ticket sales and orders, the door, reminders and thanks, the team, the venue directory, the public listing, delivery receipts, the running order, recording an answer, the words in each language with the end and the sides, the automatic reminders' switch, archiving and deleting, who must not be contacted, promo codes, leaving with unsaved changes, the vendors and their bookings, the vendor's brief, and the front page | Unapproved recommendations shown to guests, hosts and vendors would become the brand by default | DQ-2, DQ-6, DQ-7, DQ-10, DQ-12, DQ-13, DQ-14, DQ-15, DQ-16, DQ-17, DQ-18, DQ-19, DQ-20, DQ-21, DQ-22, DQ-23, DQ-24, DQ-25, DQ-26, DQ-27, DQ-28, DQ-29, DQ-30, DQ-31, DQ-32, DQ-33, DQ-34, DQ-35, DQ-36, DQ-37, DQ-38, DQ-39, DQ-40, DQ-41, DQ-42, DQ-77 |
| ~~Product has set the default dietary and drink choices offered to hosts, and which questions are on by default~~ **Met 6 November 2026:** both stay free text (C-28, C-29), accepting that the catering sheet counts free text as typed, and side, dietary and message start on (C-30) | Hosts choose per invitation | C-28 to C-30 |
| The support contacts are set in production (`VITE_SUPPORT_EMAIL`, `_PHONE`, `_WHATSAPP`, `_TELEGRAM`) | Otherwise the Help page, the two payment errors and the front page's "Talk to us" name nobody to contact | C-54, PD-180, PD-181, PD-218 |
| The data-request wording and the privacy policy are reviewed by a lawyer | Arthur drafts them; no one qualified has read them. `/privacy` is a marked placeholder until then (PD-194) | C-50, PD-156, PD-194 |
| ~~A required SIGNATURE question can no longer block attending guests~~ **Met 23 October 2026:** the backend refuses to create one (B69). It opened again with the backend's `eb77cd4`, which allows them again, and **was met again on 28 October 2026:** the reply form asks for the agreement, typed or drawn, for everyone coming ([BACKEND_REQUESTS §5](../BACKEND_REQUESTS.md#5-the-pull-of-eb77cd4)) | Those guests could not reply at all | BQ-5 (answered), PD-52 |
| ~~The palette stand-in is replaced, or accepted in writing for launch~~ **Met 12 December 2026 for the two built-in templates:** the backend sends each palette's roles and the client draws them, with the four Noto fonts the user approved. Checked in a browser on 23 December: the reviewed text contrast holds in `ivory-gold`, `sage`, `paper` and `ink`, the guest's own forms included (`test/e2e/invitation-theme.spec.ts`) | No permanent client workaround | BQ-1, BQ-2, PD-21 |
| The review's P1 and P2 fixes are applied (fixes 1, 4, 8 and 11 are done; the reply line was corrected on 18 October) | Rendering and accessibility problems | [DESIGN_REVIEW §5](DESIGN_REVIEW.md#5-fixes) |

These belong in `docs/GOING_LIVE.md` as well, which the backend asked for on 15 November (audit
Q12). That file is shared, so they go in as a change of its own, with the backend developer's review.
A waiver for the designer's gate is the product owner's to sign; PD-208 is not one (§1.1, rule 6).

## 7. When an answer arrives

1. Record it in [DESIGN_DECISIONS §2](DESIGN_DECISIONS.md#2-confirmed), with the date and who
   decided.
2. Mark the question closed, and the provisional default that stood in for it.
3. Follow the default's "If the answer differs" column.
4. Update the governing spec, the artifact and, for a review finding,
   [DESIGN_REVIEW.md](DESIGN_REVIEW.md), in the same change.
5. Update this file's counts in §4.

## 8. Not yet done

- **Fourteen review fixes are not applied:** the ones owned by the designer, product or a native
  reader.
- **The published review page is not corrected.** It stays a snapshot.
- **Some backend requests are still open.** They are sent and answered in rounds, each recorded
  in [BACKEND_REQUESTS.md](../BACKEND_REQUESTS.md) (FR-1 to FR-161, BQ-1 to BQ-11);
  [DESIGN_DECISIONS §5](DESIGN_DECISIONS.md#5-unresolved-questions) still holds their reasoning.
- **The launch gates are not yet in `docs/GOING_LIVE.md`** (§6).
- **The pages have met the real backend only in development,** since 12 November 2026: the
  end-to-end suite walks every pilot journey against the backend's own development stack, and checks
  twenty pages in hy, ru and en with axe (French is not offered for the pilot, C-58) ([ARCHITECTURE §10](../ARCHITECTURE.md#10-testing)).
  Staging, real phones and screen readers are still to come.
