# Changelog

All notable changes to Jovara (formerly Trivon, before that Alba) are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed (Jovara)

- The product is now called **Jovara**. New identity: itinerary notebook (white paper on a neutral field, raspberry `#8E1F4F`, Spectral + Figtree + DM Mono), ticket-stub Compass mark, header with three live clocks and a numbered itinerary strip with real counts, and a new animated landing page. Interface icons come from `lucide-static` (ISC).
- Session cookie renamed to `jovara_session` (signed-in users sign in once more). Internal identifiers kept on purpose are listed in `JOVARA-NOTAS.md`.

### Added (Jovara)

- Bookings can be marked completed or no-show after their time (new migration); reschedule and cancel are blocked afterwards, the conversation logs the event and reports count both.
- Open plan invoices can be cancelled: paid parts and receipts stay, cancelled parts refuse checkout and late payments are recorded for refund instead of reopening them.
- Account backup from the interface: full JSON and CSV of bookings and conversations, isolated per account, with spreadsheet formulas neutralised.
- `seed:demo` refuses to run with `NODE_ENV=production`.

### Changed

- The product is now called **Trivon** in the interface, page metadata, emails and documentation.
  New accounts name their assistant Trivon; existing accounts keep the name they have saved.
  Internal identifiers (repository URL, service and volume names, database path, environment
  variables, session cookie) are unchanged.
- The landing page addresses tourism, hospitality and businesses that serve foreign customers.
- State colours: peach for done, twilight blue for waiting, dawn rose for failure, each with an
  icon and a label. Corners have a 24 px radius.
- The horizon arc opens the landing page and the inbox.

## [1.1.0] - 2026-12-11

### Added

- Deployment: multi-stage non-root Dockerfile with a data volume and health check,
  `docker-compose.yml`, systemd units, Caddy and nginx examples, and a SQLite backup
  script with a daily timer.
- Credit card payment in 2–12 installments as a single charge.
- Delivery, read and failure receipts from WAHA and the Meta Cloud API.
- Refunds, chargebacks and cancellations reopen the paid installment.
- Plan prices from `PLAN_STUDIO_CENTS` / `PLAN_TEAM_CENTS`.
- Start-up warnings listing missing settings.

### Changed

- **Breaking:** the WAHA webhook requires an HMAC signature (`WAHA_HMAC_KEY`).
- **Breaking:** payments require the Mercado Pago webhook secret as well as the token.
- **Breaking:** email needs a sender (`SMTP_FROM` or `MAIL_FROM`) besides `SMTP_HOST`.
- Every business sends through its real provider; the example business is no longer
  simulated. The example seed is explicit, needs credentials chosen by the operator and
  refuses to run on a server with WhatsApp credentials.
- Forwarding headers are used for rate limits only with `TRUST_PROXY=1`.
- Demonstration wording removed from the pages and the plan screen.

### Fixed

- Empty variables in an env file no longer break start-up.
- A Meta phone number ID can belong to only one account.
- The server ignores `ALBA_FIXED_NOW`, which exists for tests and screenshots only.

## [1.0.0] - 2026-12-10

### Added

- WhatsApp assistant engine: approved-answer FAQ, booking flow with free-time offers,
  refund/complaint handoff rules, and handoff to a person who stays in charge of the chat.
- Trilingual assistant and interface: English, Portuguese, Spanish; client language
  detection with fallback.
- Team inbox: 3-column view, filters (unread, waiting, with Trivon, with me, resolved),
  translated messages with the original one tap away, reply preview translated before
  sending, edit-the-translation or write-directly modes, internal notes, quick replies,
  take over / return to Trivon.
- Schedule: horizon day view per staff member, free whole hours, book/reschedule/cancel
  with refund note, manual booking from the counter with new customer and attachment name.
- Automation screens: approved answers, services, menu flow, answer rehearsal.
- Reports: bookings, value booked, resolution rate, handoff reasons with filtered deep
  links, messages-by-language stacked chart, period comparison, CSV export.
- Settings: business hours, closed weekday, WhatsApp provider, assistant name, plan.
- Accounts: own sign-up, sign-in, password recovery by single-use emailed link; scrypt
  password hashing; per-IP rate limiting on sensitive routes; owner-only data access.
- Payments: Mercado Pago Checkout Pro per installment; full, 2–12 installments, half now,
  part-now-and-rest-later; receipts with installment history and webhook confirmation
  verified by signature and amount re-read from the provider.
- AI via OpenRouter with configurable model, cost cap math, and a guardrail that never
  lets the model quote a price nobody approved.
- Demo seed for the fictional studio Ateliê Horizonte (e2e/screenshots/deterministic
  captures with a fixed clock).
- End-to-end Playwright suite at 390/768/1366/1440 widths with axe accessibility checks,
  plus deterministic screenshot and preview GIF scripts.

[1.0.0]: https://github.com/edsoncantuaria/alba/releases/tag/v1.0.0
