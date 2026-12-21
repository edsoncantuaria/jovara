<a id="readme-top"></a>

<p align="center">
  <img src="docs/assets/logo.svg" alt="Jovara logo: a ticket stub with a compass" width="160">
</p>

<h1 align="center">Jovara</h1>

<p align="center">
  <strong>A trilingual AI assistant on WhatsApp (English, Portuguese, Spanish) that answers in your visitor's language and lands the booking on your day.</strong><br>
  For tourism, hospitality and businesses that serve foreign customers — with FAQ, simple scheduling and a human who takes over when it matters.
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
  <a href="https://github.com/edsoncantuaria/jovara/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/badge/CI-GitHub_Actions-informational"></a>
  <img alt="Tests: 218 (94 Vitest + 124 Playwright)" src="https://img.shields.io/badge/tests-218-informational">
  <img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-informational">
</p>

> [!IMPORTANT]
> A fresh install is empty and sends real messages and charges through the providers you
> configure. Nothing is simulated: whatever is not configured fails visibly. The studio
> "Ateliê Horizonte" in the screenshots is fictional example data, loaded only on request.

<p align="center">
  <img src="docs/assets/preview.gif" alt="Jovara landing: the example itinerary unfolds line by line, the tear-off stub slides and the CONFIRMED stamp settles" width="760">
</p>

## What it is

Jovara is a WhatsApp assistant for tourism, hospitality and other businesses that serve foreign
customers and lose bookings to language and time:
the client writes in Spanish at midnight, the owner answers hours later in the wrong
language, and the slot is gone. Jovara reads the message, answers from an approved list
in the client's language, offers free whole hours from the real schedule, books the
one the client picks, and hands the conversation to a person whenever the question is
not on the approved list — refunds, complaints, anything with money or feelings.

The team reads every incoming message translated, with the original one tap away,
replies in their own language, checks the translated preview before sending (or edits
the translation directly), and takes the chat back with one button. Jovara stays quiet
while a person is in charge and resumes when they return the conversation.

It is a complete Node.js application: own accounts with password recovery, owner-only
data access, a trilingual interface and payments with card installments or in parts, with
receipts.

### What it is not

- Not a simple neighbourhood menu bot, and not a multichannel sales funnel: one channel
  (WhatsApp), three languages, FAQ, simple booking and handoff.
- Not a no-code bot builder: the approved answers and menu flow are edited in the
  product, but there is no drag-and-drop canvas.
- Not a mass-marketing tool: no campaigns, no broadcasts.
- Not an unofficial WhatsApp bridge: providers are WAHA (self-hosted) and the Meta
  Cloud API, both with signature-verified webhooks.
- Not a payment processor: Mercado Pago charges and confirms. Refunds of client
  bookings are notes for the team; the money is returned outside Jovara.

## Quickstart

```bash
npm ci
cp .env.example .env   # fill in what you will use
npm run dev            # http://127.0.0.1:8788
```

Create your account at `/entrar.html?modo=criar`. The server prints at start-up which
settings are still missing.

### Optional example data

To explore the screens with a fictional studio, choose your own credentials and run, on
an instance **without** WhatsApp credentials:

```bash
DEMO_EMAIL=you@yourdomain.com DEMO_PASSWORD='choose-a-long-one' npm run seed:demo
```

The public page offers its "ask it yourself" box only when this example account exists.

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
| Recover a password with a single-use emailed link                              | sign-in → Forgot password; `e2e/flows.spec.ts`                                      |
| Confirm the AI never quotes an unapproved price                                | Automation → rehearsal; `test/unit/domain.test.ts`                                  |

## What it does

- **Inbox**: three columns (list, conversation, client card), filters for unread,
  waiting-for-team, with-Jovara, assigned and resolved, search by name/phone/language,
  internal notes, quick replies, attachments by file name.
- **Scheduling**: one day view per staff member, free whole hours only, manual booking from the counter, then mark each booking as completed or no-show once its time has passed (reschedule and cancel are blocked after that).
- **Automation**: approved answers with keywords per language, services with length,
  approved price, capacity and staff, a menu flow the client navigates by number, and
  an answer rehearsal screen that runs the real engine.
- **Reports**: bookings made by Jovara, value booked at list price, resolution rate,
  handoff reasons that deep-link into a filtered inbox, messages by language with a
  period comparison and CSV export. Account backup: full JSON (business, services, answers,
  customers, conversations with messages, bookings, receipts; no secrets) and CSV of bookings and
  conversations, with spreadsheet formulas neutralised.
- **Payments**: two yearly plans (Studio, Team), full / 2–12 installments / half now /
  part now, or one card charge in 2–12 installments, through Mercado Pago Checkout Pro, receipts with balance, plan
  active only when fully paid. An open invoice can be cancelled: paid parts and their receipts stay,
  open parts stop accepting checkout.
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
| WAHA and Meta webhooks refuse unsigned requests; receipts update the message state                                   | [`test/integration/webhooks.test.ts`](test/integration/webhooks.test.ts)                                                                   |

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

- Node.js **22.13+** (uses the built-in `node:sqlite`) and npm, or Docker with Compose
- A domain with HTTPS for production (providers only call `https` webhooks)
- Chromium for Playwright (`npx playwright install chromium`) and, optionally, ffmpeg

## Configuration

Copy `.env.example` to `.env`. An empty value means default or off.

| Variable                                                                                                                                            | What it is                                                                                                                                                     |
| --------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `APP_URL`                                                                                                                                           | Public address, e.g. `https://jovara.yourdomain.com`. Used in email links, webhook URLs and payment callbacks. `https` also makes the session cookie `Secure`. |
| `HOST`, `PORT`                                                                                                                                      | Where the server listens (default `127.0.0.1:8788`).                                                                                                           |
| `DATABASE_FILE`                                                                                                                                     | SQLite file (default `data/alba.sqlite`).                                                                                                                      |
| `COOKIE_SECURE`                                                                                                                                     | `1`/`0` to override the automatic choice.                                                                                                                      |
| `TRUST_PROXY`                                                                                                                                       | `1` behind a reverse proxy, so rate limits see the client address. Leave empty if the app is exposed directly.                                                 |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_SECURE`, `SMTP_FROM`                                                                      | Password recovery email. Host and sender are required; port 587 by default; `SMTP_SECURE=1` for port 465.                                                      |
| `META_ACCESS_TOKEN`, `META_APP_SECRET`, `META_VERIFY_TOKEN`                                                                                         | Meta Cloud API.                                                                                                                                                |
| `META_TEMPLATE_NAME`, `META_GRAPH_VERSION`, `META_API_BASE`                                                                                         | Approved template (default `resume_conversation`) and API overrides.                                                                                           |
| `WAHA_URL`, `WAHA_API_KEY`, `WAHA_SESSION`, `WAHA_HMAC_KEY`                                                                                         | WAHA. The HMAC key is required to accept incoming messages.                                                                                                    |
| `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET`, `MERCADOPAGO_API_BASE`                                                                    | Payments. Both credentials are required.                                                                                                                       |
| `PLAN_STUDIO_CENTS`, `PLAN_TEAM_CENTS`                                                                                                              | Yearly plan prices in BRL cents (defaults `89000`, `169000`; minimum `10000`).                                                                                 |
| `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`, `OPENROUTER_FALLBACK_MODEL`, `OPENROUTER_BASE_URL`, `OPENROUTER_USD_PER_M_IN`, `OPENROUTER_USD_PER_M_OUT` | AI answers and translation; the two prices only feed the cost estimate.                                                                                        |
| `DEMO_EMAIL`, `DEMO_PASSWORD`                                                                                                                       | Only read by `npm run seed:demo`.                                                                                                                              |

### Where each credential comes from

- **SMTP**: your email provider. With Gmail, turn on 2-step verification and create an
  _app password_; use `smtp.gmail.com`, port `587`, your address as user.
- **Meta Cloud API**: at [developers.facebook.com](https://developers.facebook.com) create a
  Business app and add _WhatsApp_. Token: a permanent _system user_ token with
  `whatsapp_business_messaging`. `META_APP_SECRET`: _App settings → Basic_.
  `META_VERIFY_TOKEN`: invent one (`openssl rand -hex 32`). Under _WhatsApp → Configuration_
  set the callback URL to `APP_URL/api/webhooks/meta` with that token and subscribe to
  `messages`. Paste the **Phone number ID** in Jovara → Settings. Create a template without
  variables named `resume_conversation` in `en`, `es` and `pt_BR` for replies after 24 h.
- **WAHA** (unofficial; the number can be blocked): run
  [WAHA](https://waha.devlike.pro), set its API key as `WAHA_API_KEY`, generate
  `WAHA_HMAC_KEY` with `openssl rand -hex 32`, and configure the session webhook with the
  URL shown in Jovara → Settings, events `message` and `message.ack`, and the same value as
  HMAC key. One WAHA session serves one business.
- **Mercado Pago**: in [Your integrations](https://www.mercadopago.com.br/developers/panel/app)
  copy the production _Access token_. Under _Webhooks_ add
  `APP_URL/api/webhooks/mercadopago` for _Payments_ and copy the _secret signature_.
  Interest on card installments is set in your Mercado Pago account.
- **OpenRouter**: create a key with a spending limit at
  [openrouter.ai/keys](https://openrouter.ai/keys).

## Deploy

One server, one SQLite file, one operator. Sign-up is open to whoever reaches the site.

### Docker Compose

```bash
git clone https://github.com/edsoncantuaria/jovara.git && cd jovara
cp .env.example .env && chmod 600 .env   # set APP_URL=https://your-domain and the providers
docker compose up -d --build
curl http://127.0.0.1:8788/api/health
```

The app listens only on the host's loopback. Put HTTPS in front with
[`deploy/Caddyfile`](deploy/Caddyfile) (`sudo cp deploy/Caddyfile /etc/caddy/Caddyfile`,
edit the domain, `sudo systemctl reload caddy`) or [`deploy/nginx.conf`](deploy/nginx.conf)
plus `certbot --nginx`.

```bash
# backup (schedule it with cron) and copy it off the server
docker compose exec alba node --import tsx scripts/backup.ts /data/backups
docker compose cp alba:/data/backups ./backups

# restore
docker compose stop alba
docker compose run --rm alba sh -c 'cp /data/backups/FILE.sqlite /data/alba.sqlite && rm -f /data/alba.sqlite-wal /data/alba.sqlite-shm'
docker compose start alba

# update
git pull && docker compose up -d --build
```

### systemd on a VPS

With Node.js 22 installed as `/usr/bin/node`:

```bash
sudo useradd --system --home /var/lib/alba --shell /usr/sbin/nologin alba
sudo git clone https://github.com/edsoncantuaria/jovara.git /opt/alba
cd /opt/alba && sudo npm ci --omit=dev
sudo install -D -m 600 .env.example /etc/alba/alba.env
sudoedit /etc/alba/alba.env   # APP_URL, DATABASE_FILE=/var/lib/alba/alba.sqlite, TRUST_PROXY=1, providers
sudo cp deploy/alba.service deploy/alba-backup.service deploy/alba-backup.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now alba alba-backup.timer
journalctl -u alba -n 30
```

Then set up the reverse proxy as above. Backups run daily into `/var/lib/alba/backups`
(14 days kept); copy them to another machine. To restore: `sudo systemctl stop alba`, copy
the backup over `alba.sqlite` (owner `alba`), delete `alba.sqlite-wal` and
`alba.sqlite-shm`, start again. To update: `sudo git pull && sudo npm ci --omit=dev &&
sudo systemctl restart alba`.

## How to test

The same commands CI runs:

```bash
npm run check        # typecheck + lint
npm run format:check
npm test             # 94 unit + integration tests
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

**Does it need a WhatsApp Business account to try it?** No. Load the example data: the
inbox, schedule and reports work without a provider. Messages then show as not delivered.

**What does the AI cost?** Without `OPENROUTER_API_KEY`, nothing — only the approved
list answers. With it, the settings screen shows the estimated cost per 100 messages
from the price variables in `.env.example`; the estimate is a calculation, not a
measurement, and model prices change.

**Can it be used for a real business?** Yes: follow [Deploy](#deploy) on your own server
and connect your own providers.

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

No telemetry and no analytics. The database is a local file you control. The server touches only the providers you
configure: your WhatsApp provider, your SMTP server, OpenRouter when a key is set, and
Mercado Pago when payments are enabled.

---

Built by Edson Cantuaria · [edsondev.com.br](https://edsondev.com.br). The Ateliê
Horizonte and its clients are fictional.

## Ecosystem

Complete on its own. Declared integration, where a real flow exists: a
traveller conversation becomes a lead/deal in the conversation hub (Ostiva)
and a booking here (`lead.criado`, `reserva.criada`); charge events leave as
signed webhooks through the webhook bus (Nuncia). WhatsApp is the primary
channel. Today the product is connectable through its HTTP API and channel
webhooks; the sibling connector is not implemented yet and no screen depends
on it.
