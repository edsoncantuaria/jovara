# Security policy

## Reporting a vulnerability

Found a security problem? Please report it privately instead of opening a public issue:

- Email: **edsoncantuaria@outlook.com**
- Subject: `[jovara security] <short summary>`

You will get an answer within 5 business days. Please do not disclose the details publicly
until a fix is released.

## Scope

Jovara is a self-hosted WhatsApp assistant. The following are in scope:

- The HTTP server (`src/server.ts`, `src/routes/`): authentication, sessions, business
  data isolation, webhooks (WhatsApp WAHA/Meta, Mercado Pago), rate limiting.
- The browser client (`public/`): XSS through rendered content, CSRF/Origin checks.
- Build and dependency configuration.

## Out of scope

- Anything running on a machine you do not control (the test suite runs against local
  doubles of the external providers, with no secrets).
- Reports that require access to a deployment with real credentials.

## Threat model in one paragraph

Jovara assumes a single operator per database file. Session cookies are `HttpOnly` and
`SameSite=Lax`, `Secure` when `APP_URL` is `https`. Writes require a JSON `Content-Type`
and a same-origin `Origin`. Every provider webhook verifies the provider's signature in
constant time and refuses requests without it: WAHA `X-Webhook-Hmac` (SHA-512), Meta
`X-Hub-Signature-256`, Mercado Pago `x-signature`; payment state is re-read from the
Mercado Pago API before anything changes. Sign up, sign in and password recovery are rate
limited per client address (forwarding headers are trusted only with `TRUST_PROXY=1`).
Passwords are salted and hashed with scrypt; recovery links are single-use, expire, and
revoke existing sessions. Every business may only read and write rows that belong to it.
