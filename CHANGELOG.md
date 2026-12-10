# Changelog

All notable changes to Alba are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-12-10

### Added

- WhatsApp assistant engine: approved-answer FAQ, booking flow with free-time offers,
  refund/complaint handoff rules, and handoff to a person who stays in charge of the chat.
- Trilingual assistant and interface: English, Portuguese, Spanish; client language
  detection with fallback.
- Team inbox: 3-column view, filters (unread, waiting, with Alba, with me, resolved),
  translated messages with the original one tap away, reply preview translated before
  sending, edit-the-translation or write-directly modes, internal notes, quick replies,
  take over / return to Alba.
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
