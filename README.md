<a id="readme-top"></a>

<p align="center">
  <img src="docs/assets/logo.svg" alt="Alba logo: a sun resting on a horizon line" width="160">
</p>

<h1 align="center">Alba</h1>

<p align="center">
  <strong>A WhatsApp assistant that answers in your client's language and lands the booking on your day.</strong><br>
  For small studios, guides and workshops that serve visitors and locals — with FAQ, simple scheduling and a human who takes over when it matters.
</p>

<p align="center">
  <a href="#quickstart">Quickstart</a> ·
  <a href="#what-it-is">What it is</a> ·
  <a href="#features">Features</a> ·
  <a href="#what-it-validates">What it validates</a> ·
  <a href="#how-to-test">How to test</a> ·
  <a href="#license">License</a>
</p>

<p align="center">
  English · <a href="README.pt-BR.md">Português</a> · <a href="README.es.md">Español</a>
</p>

<p align="center">
  <a href="https://github.com/edsoncantuaria/alba/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/badge/CI-GitHub_Actions-informational"></a>
  <img alt="Tests: 200 (76 Vitest + 124 Playwright)" src="https://img.shields.io/badge/tests-200-informational">
  <img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-informational">
</p>

> [!IMPORTANT]
> Everything in this repository runs against **fictional data** for the demo studio
> "Ateliê Horizonte" (ceramics in Paraty). Nothing is sent to WhatsApp, no model is
> billed without an API key, and the plan prices are demonstration values, to be
> confirmed. Alba is a working product, not a consulting service.

<p align="center">
  <img src="docs/assets/preview.gif" alt="Alba landing: as you scroll, the horizon strip acts as the demo day's clock, moving the sun from 9:00 to 18:00" width="760">
</p>

## What it is

Alba is a WhatsApp assistant for businesses that lose bookings to language and time:
the client writes in Spanish at midnight, the owner answers hours later in the wrong
language, and the slot is gone. Alba reads the message, answers from an approved list
in the client's language, offers free whole hours from the real schedule, books the
one the client picks, and hands the conversation to a person whenever the question is
not on the approved list — refunds, complaints, anything with money or feelings.

The team reads every incoming message translated, with the original one tap away,
replies in their own language, checks the translated preview before sending (or edits
the translation directly), and takes the chat back with one button. Alba stays quiet
while a person is in charge and resumes when they return the conversation.

It is a complete Node.js application: own accounts with password recovery, owner-only
data access, a trilingual interface, payments per installment with receipts, and a
deterministic demo you can run offline from a clean clone.

### What it is not

- Not a no-code bot builder: the approved answers and menu flow are edited in the
  product, but there is no drag-and-drop canvas.
- Not a mass-marketing tool: no campaigns, no broadcasts.
- Not an unofficial WhatsApp bridge: providers are WAHA (self-hosted) and the Meta
  Cloud API, both with signature-verified webhooks.
- Not money-handling software: Mercado Pago checkout links are generated and confirmed
  by webhook, but refunds are recorded as notes for the team — the money is refunded
  outside Alba.

## Quickstart

```bash
npm ci
npm run seed:demo
npm run dev
```

Open `http://127.0.0.1:8788`. The demo account is created by the seed script:

```
demo account created: demo@alba.test (password in the README)
```

Sign in with **demo@alba.test / demo-alba-2026** (demo credentials live only here and in
`scripts/seed-demo.ts` — never shown on a screen). The inbox opens with 37
conversations, a booked day and a plan screen, all fictional and derived from the same
seed, with the clock pinned to Thursday 10 December 2026, 14:30. Without API keys, the
assistant answers only from the approved list and the password-recovery screen says the
server cannot send email — both honest behaviours, both covered by tests.

## Features

| You can verify                                                                 | Where                                                                               |
| ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| Answer a Spanish client from the approved list and hand off a refund request   | inbox → conversation; `test/integration/conversations.test.ts`                      |
| Book, reschedule, cancel with refund note; double bookings are refused         | agenda; `test/integration/bookings.test.ts`                                         |
| Reply translated, edit the preview, or write directly in the client's language | conversation → Reply; `test/integration/conversations.test.ts`, `e2e/flows.spec.ts` |
| Pay a plan in 2–12 installments, half now, or part now and rest later          | plan screen; `test/integration/billing.test.ts`                                     |
| See receipts with installment history and balance                              | plan screen → receipts                                                              |
| Compare periods and export reports as CSV                                      | reports; `e2e/behavior.spec.ts`                                                     |
| Switch the whole interface between English, Portuguese and Spanish             | header language switcher; `public/js/i18n.js`                                       |
| Recover a password with a single-use emailed link                              | sign-in → I forgot my password; `e2e/flows.spec.ts`                                 |
| Confirm the AI never quotes an unapproved price                                | Automation → rehearsal; `test/unit/domain.test.ts`                                  |

## What it does

- **Inbox**: three columns (list, conversation, client card), filters for unread,
  waiting-for-team, with-Alba, with-me and resolved, search by name/phone/language,
  internal notes, quick replies, attachments by file name.
- **Scheduling**: one horizon per staff member per day, free whole hours only, booked
  slots rise onto the horizon line when confirmed, manual booking from the counter.
- **Automation**: approved answers with keywords per language, services with length,
  approved price, capacity and staff, a menu flow the client navigates by number, and
  an answer rehearsal screen that runs the real engine.
- **Reports**: bookings made by Alba, value booked at list price, resolution rate,
  handoff reasons that deep-link into a filtered inbox, messages by language with a
  period comparison and CSV export.
- **Payments**: two yearly plans (Studio, Team), full / 2–12 installments / half now /
  part now, Mercado Pago Checkout Pro per installment, receipts with balance, plan
  active only when fully paid.
- **Accounts**: sign-up, sign-in, single-use password recovery links by email, session
  cookies, per-IP rate limiting on sensitive routes, owner-only data access.

## What it validates

| Validation                                                                                                           | Test                                                                                                                                       |
| -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Free hours are whole, inside business hours, and per staff member; closed weekday and past days return nothing       | [`test/unit/domain.test.ts`](test/unit/domain.test.ts)                                                                                     |
| Overlapping starts are refused for the same person; moving a booking frees its slot                                  | [`test/unit/domain.test.ts`](test/unit/domain.test.ts), [`test/integration/bookings.test.ts`](test/integration/bookings.test.ts)           |
| Payment split accepts only 2–12 installments and valid partial amounts; parts always sum to the total                | [`test/unit/domain.test.ts`](test/unit/domain.test.ts)                                                                                     |
| Wrong webhook signatures and mismatched amounts are rejected; retries stay idempotent                                | [`test/integration/billing.test.ts`](test/integration/billing.test.ts)                                                                     |
| One business can never read or change another's conversations, bookings or installments                              | [`test/integration/conversations.test.ts`](test/integration/conversations.test.ts), [`e2e/access.spec.ts`](e2e/access.spec.ts)             |
| Sign-in limits per IP; five failures lock the account until the window passes                                        | [`test/integration/auth.test.ts`](test/integration/auth.test.ts)                                                                           |
| Password recovery sends a single-use link, refuses short/expired tokens, and revokes old sessions                    | [`test/integration/auth.test.ts`](test/integration/auth.test.ts), [`e2e/flows.spec.ts`](e2e/flows.spec.ts)                                 |
| Cross-origin writes without JSON are refused; security headers are sent                                              | [`test/integration/auth.test.ts`](test/integration/auth.test.ts)                                                                           |
| The model draft that quotes an unapproved price never reaches the client                                             | [`test/unit/domain.test.ts`](test/unit/domain.test.ts), [`test/integration/conversations.test.ts`](test/integration/conversations.test.ts) |
| A duplicate WhatsApp delivery is ignored; a wrong webhook key is refused                                             | [`test/integration/conversations.test.ts`](test/integration/conversations.test.ts)                                                         |
| No horizontal scroll at 390/768/1366/1440; axe serious/critical violations; reduced-motion turns every animation off | [`e2e/screens.spec.ts`](e2e/screens.spec.ts), [`e2e/behavior.spec.ts`](e2e/behavior.spec.ts)                                               |

## Screenshots

| Surface                | English                                            | Português                                                | Español                                                  |
| ---------------------- | -------------------------------------------------- | -------------------------------------------------------- | -------------------------------------------------------- |
| Landing                | ![Landing](docs/screenshots/landing.png)           | ![Landing pt](docs/screenshots/landing-pt.png)           | ![Landing es](docs/screenshots/landing-es.png)           |
| Inbox                  | ![Inbox](docs/screenshots/inbox.png)               | ![Inbox pt](docs/screenshots/inbox-pt.png)               | ![Inbox es](docs/screenshots/inbox-es.png)               |
| Conversation           | ![Conversation](docs/screenshots/conversation.png) | ![Conversation pt](docs/screenshots/conversation-pt.png) | ![Conversation es](docs/screenshots/conversation-es.png) |
| Schedule               | ![Schedule](docs/screenshots/schedule.png)         | ![Schedule pt](docs/screenshots/schedule-pt.png)         | ![Schedule es](docs/screenshots/schedule-es.png)         |
| Reports                | ![Reports](docs/screenshots/reports.png)           | ![Reports pt](docs/screenshots/reports-pt.png)           | ![Reports es](docs/screenshots/reports-es.png)           |
| Plan and payments      | ![Plan](docs/screenshots/plan.png)                 | ![Plan pt](docs/screenshots/plan-pt.png)                 | ![Plan es](docs/screenshots/plan-es.png)                 |
| Inbox (mobile, 390 px) | ![Mobile inbox](docs/screenshots/mobile-inbox.png) | —                                                        | —                                                        |

## Requirements

- Node.js **22.13+** (uses the built-in `node:sqlite`)
- npm (ships with Node)
- Chromium for Playwright (installed by `npx playwright install chromium`)
- ffmpeg, optional, only to regenerate `docs/assets/preview.gif`

## Install

```bash
git clone https://github.com/edsoncantuaria/alba.git
cd alba
npm ci
```

No `.env` is needed to run the demo. Copy `.env.example` to `.env` only when connecting
real providers (OpenRouter, SMTP, WAHA/Meta, Mercado Pago); every variable is documented
there by name.

## Run from source

```bash
npm run seed:demo   # creates data/alba.sqlite with the fictional studio
npm run dev         # http://127.0.0.1:8788 (watch mode)
npm start           # without watch
```

Connect a WhatsApp provider by pointing `WAHA_URL` (or the Meta variables) at your
instance; the webhook endpoints are `/api/webhooks/waha` and `/api/webhooks/meta`.
Set `OPENROUTER_API_KEY` to let the assistant draft free-form answers — without it, the
engine answers only from the approved list, which is also how it behaves when the model
fails.

## How to test

The same commands CI runs:

```bash
npm run check        # typecheck + lint
npm run format:check
npm test             # 76 unit + integration tests
npm run test:e2e     # 124 Playwright tests at 390, 768, 1366 and 1440
```

`npm run test:e2e` starts its own server with local doubles for every provider and a
fixed clock, so it passes from a clean clone with no network and no secrets. Media for
this README is regenerated with `npm run screenshots` (writes `capturas/` and, when
ffmpeg is present, `docs/assets/preview.gif`). `npm run measure` prints the code-size
report tracked in [`docs/decisions.md`](docs/decisions.md).

## Decisions

| Folder                                                   | Why                                                                                 |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `src/domain/`                                            | Pure rules (schedule, payment split, engine, guardrail) — no I/O, fully unit-tested |
| `src/data/`                                              | One file per aggregate; SQL lives here, nowhere else                                |
| `src/services/`                                          | Use cases; routes stay thin                                                         |
| `src/routes/`                                            | Validate input, call services, return JSON                                          |
| `src/ai/`, `src/providers/`, `src/billing/`, `src/mail/` | Adapters; each provider behind a test double                                        |
| `public/`                                                | One HTML file per screen; vanilla JS modules; no build step                         |
| `migrations/`                                            | Numbered SQL, applied by `src/db/migrate.ts`                                        |
| `scripts/stack.ts`                                       | One local stack: app + doubles, used by e2e and screenshots                         |

More context in [`docs/decisions.md`](docs/decisions.md) (n8n as the reference
repository, why `node:sqlite`, why no frontend framework).

## i18n

The interface ships in English (default), Portuguese and Spanish; the header switcher
persists the choice in `localStorage` and `?lang=` overrides it for links. Client
messages are detected per conversation (EN, pt-BR, ES with fallback), and the assistant
answers in the language the client wrote. Bot-facing text lives in
`src/data/catalog.ts` and `src/seed/demo-data.ts`; UI strings in `public/js/i18n.js`
and `A.L(...)` calls per screen.

## FAQ

**Does it need a WhatsApp Business account to try it?** No. Run the demo seed: the
inbox, schedule and reports work fully offline. A provider is only needed for real
message delivery.

**What does the AI cost?** Without `OPENROUTER_API_KEY`, nothing — only the approved
list answers. With it, the settings screen shows the estimated cost per 100 messages
from the price variables in `.env.example`; the estimate is a calculation, not a
measurement, and model prices change.

**Can I use it for a real business?** The code is production-shaped (auth, isolation,
rate limits, signature-verified webhooks), but it ships with fictional data and no
hosting story; you run it on your own server and connect your own providers.

**Why does the assistant hand off so much?** By rule: refunds, complaints, anything not
covered by an approved answer. Quiet handing off is a feature, not a failure.

## Roadmap

- [x] Trilingual assistant (EN, pt-BR, ES) with approved answers and menu flow
- [x] Booking with free whole hours, reschedule, cancel and refund notes
- [x] Team inbox with translation preview and take over/return
- [x] Payments in parts (2–12x, half, partial) with receipts and webhook confirmation
- [x] Reports with period comparison and CSV export
- [x] Own accounts, password recovery, owner-only access, rate limiting
- [ ] Voice notes transcription
- [ ] Multi-number businesses
- [ ] Scheduled reminder messages before each booking

## Contributing

Read [`CONTRIBUTING.md`](CONTRIBUTING.md) for the commands, the layout and the test
expectations. Bug reports follow the issue template. Security issues go privately to
the contact in [`SECURITY.md`](SECURITY.md).

## License

[MIT](LICENSE) © Edson Cantuaria A. Neto.

## Privacy

No telemetry, no analytics, no third-party requests at runtime. The demo database is
local (`data/alba.sqlite`, git-ignored). Real deployments touch only the providers you
configure: your WhatsApp provider, your SMTP server, OpenRouter when a key is set, and
Mercado Pago when payments are enabled.

---

Built by Edson Cantuaria · [edsondev.com.br](https://edsondev.com.br). The Ateliê
Horizonte, its clients and its prices are fictional.
