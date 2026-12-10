# Security policy

## Reporting a vulnerability

Found a security problem? Please report it privately instead of opening a public issue:

- Email: **edsoncantuaria@outlook.com**
- Subject: `[alba security] <short summary>`

You will get an answer within 5 business days. Please do not disclose the details publicly
until a fix is released.

## Scope

Alba is a self-hosted demo/production starting point for a WhatsApp assistant. The
following are in scope:

- The HTTP server (`src/server.ts`, `src/routes/`): authentication, sessions, business
  data isolation, webhooks (WhatsApp WAHA/Meta, Mercado Pago), rate limiting.
- The browser client (`public/`): XSS through rendered content, CSRF/Origin checks.
- Build and dependency configuration.

## Out of scope

- Anything running on a machine you do not control (the demo intentionally runs with
  external providers stubbed out and no secrets).
- Reports that require access to a deployment with real credentials.

## Threat model in one paragraph

Alba assumes a single operator per database file. Session cookies are `HttpOnly` and
`SameSite=Lax` (`Secure` when `COOKIE_SECURE=1`). Writes require a JSON `Content-Type`
and a same-origin `Origin`. Provider webhooks verify shared-secret HMAC signatures
(WAHA/Meta `x-hub-signature-256`, Mercado Pago `x-signature`) and re-read payment state
from the provider API before marking an installment paid. Sensitive routes (sign up,
sign in, password recovery, insights export) are rate limited per IP. Passwords are
salted and hashed with scrypt; password recovery links are single-use, expire, and
revoke existing sessions. Every business may only read and write rows that belong to it.
