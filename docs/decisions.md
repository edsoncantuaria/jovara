# Decisions

Why the code looks the way it does. Each entry: the decision, the alternative rejected,
and what it protects.

## Reference repository

The issue names [n8n-io/n8n](https://github.com/n8n-io/n8n) as the clean-code reference.

| Reference                                             | What was mirrored                                                                                                      | Where                                                              | Divergence                                                                                        |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| n8n `CONTRIBUTING.md` directory structure             | A documented layout table with one responsibility per folder                                                           | `CONTRIBUTING.md` (Project layout)                                 | Not a monorepo: a single app does not need workspaces                                             |
| n8n test suites (unit, integration, e2e)              | Three separate suites with distinct jobs in CI                                                                         | `test/`, `e2e/`, `.github/workflows/ci.yml`                        | Vitest only (no Jest dual setup); Playwright instead of a custom runner                           |
| n8n `.editorconfig`, PR/issue templates, CI workflows | Same root files with the same role                                                                                     | `.editorconfig`, `.github/`                                        | `ci-pr-quality.yml`/`ci-check-pr-title.yml` collapsed into one `ci.yml` for a single-package repo |
| n8n workflow-in-JSON mindset                          | The bot behaviour is data (approved answers, services, menu flow) stored in SQLite, editable in the UI, not hard-coded | `src/data/catalog.ts`, `src/seed/demo-data.ts`, Automation screens | —                                                                                                 |
| n8n self-hosted compose (rejected alternative)        | The issue itself allows Node with the same state machine when n8n is too heavy                                         | whole repo                                                         | Chosen: Node 22 + Hono + `node:sqlite`, zero runtime services needed for the demo                 |

## Stack

| Decision                                                      | Instead of              | Why                                                                                                                                                 |
| ------------------------------------------------------------- | ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hono                                                          | Express                 | Small, typed, Web-standard handlers; the app also runs on `@hono/node-server` only                                                                  |
| `node:sqlite` (`DatabaseSync`)                                | better-sqlite3 / Prisma | Zero dependencies and zero build step for the database; synchronous access fits the small server; one driver file wraps it (`src/db/connection.ts`) |
| Vanilla JS + CSS in `public/`                                 | React/Vue/Vite          | The product is 14 screens; no build step keeps the client readable and the deploy story trivial; shared behaviour lives in `public/js/*.js` modules |
| Zod for env + input                                           | manual parsing          | One schema validates environment variables and request bodies with the same style                                                                   |
| scrypt (Node crypto) for passwords                            | bcrypt/argon2           | No native dependency; memory-cost parameters set explicitly in `src/lib/crypto.ts`                                                                  |
| Local test doubles for OpenRouter/SMTP/WAHA/Meta/Mercado Pago | recorded fixtures       | `npm run test:e2e` and `npm run screenshots` run offline, from a clean clone, with no secrets (doubles in `scripts/stack.ts`)                       |

## Product rules

- **The bot never quotes a price nobody approved.** `src/domain/guardrail.ts` extracts
  money amounts from a model draft and rejects any value absent from the approved texts
  and services; the unit tests pin this (`test/unit/domain.test.ts`). The alternative —
  prompt-only discipline — is not enforceable.
- **Payments are integral parts, never floats.** `src/domain/payment-plan.ts` splits the
  total in integer cents; 2–12 installments, half now, or one part now and the rest
  later. Tests assert the parts always sum to the total.
- **A webhook never trusts its body alone.** Mercado Pago notifications are
  signature-checked and the payment is re-read from the provider API before an
  installment is marked paid; retries are idempotent (`test/integration/billing.test.ts`).
- **One business never sees another's rows.** Every query filters by `business_id` and
  the e2e access suite opens two accounts in parallel to prove isolation.
- **The 24-hour WhatsApp window is enforced server-side**, not just in the UI
  (`test/integration/conversations.test.ts`).

## Files above 300 lines (documented exceptions)

`npm run measure` reports production files larger than the 300-line target. Above 500
is a defect; there are none.

| File                    | Lines | Why it stays                                                                                                                                                         |
| ----------------------- | ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/seed/demo-data.ts` | 398   | Text catalog of the fictional studio's demo content (conversations, answers, bookings); splitting it would scatter the story that must stay coherent between screens |
| `src/seed/demo.ts`      | 326   | Derives the whole demo dataset from the catalog and inserts it in dependency order; the insert order is the reason it is one readable procedure                      |

The largest file outside seeds is `src/data/catalog.ts` (240 lines), also a text catalog
(bot answers in three languages), covered by the same documented exception.

## Landing and accessibility choices

- The horizon strip is `position: sticky` at the bottom and the page scroll drives the
  demo clock (9:00 → 18:00); only `transform`/`opacity` change, and
  `prefers-reduced-motion` pins the clock at 13:00 with no reveal movement.
- The `.hora` chapter label uses `width: max-content` because its active state scales
  1.35× and must never push the page wider than the viewport on phones.
- Nothing may rely on `overflow-x: clip` to hide layout overflow: the entry offsets of
  the reveal animation are clamped to the space available around each block
  (`public/js/telas/landing-dia.js`, `revelar()`), so the full-bleed horizon and the
  "no horizontal scroll" e2e assertion can coexist.
- Media in the README is generated by `npm run screenshots` (PNG set in
  `docs/screenshots/`, GIF in `docs/assets/preview.gif` via ffmpeg when installed).
  Rebuilding the GIF is content-idempotent, not byte-identical: Chromium rasterizes
  subpixel-positioned edges with ±1-channel jitter that changes between runs, so the
  chain quantizes each RGB channel to steps of 4 (stabilizing the `palettegen` output),
  fast-forwards CSS animations and transitions at capture time, and replaces the
  committed asset only when the decoded frames differ (md5) beyond raster noise
  (PSNR below 40 dB). Re-running `npm run screenshots` therefore leaves the tree clean
  unless the landing actually changed, in which case the updated GIF is committed once.

## Production

| Decision                                                                         | Instead of                    | Why                                                                                                             |
| -------------------------------------------------------------------------------- | ----------------------------- | --------------------------------------------------------------------------------------------------------------- |
| One container or systemd service plus a SQLite file                              | managed database              | One operator and low write volume; backup is one consistent file (`VACUUM INTO`)                                |
| `tsx` as a runtime dependency                                                    | a compile step                | The sources use bundler-style imports; adding a build only for deploy would create a second way to run the code |
| Reverse proxy on the host, app bound to loopback                                 | TLS inside the app            | Certificates are renewed by Caddy or certbot                                                                    |
| A fail-closed answer for every unconfigured provider                             | simulated success             | Mail answers 503, payments answer 503 and create no receipt, messages show as not delivered                     |
| WAHA webhook requires HMAC besides the secret path                               | secret path alone             | A leaked URL (logs, screenshots) must not be enough to inject messages                                          |
| Card installments as one charge (`card`), next to split charges (`installments`) | replacing split charges       | The first is the card's own installment plan; the second is partial payment over time                           |
| Receipts in `delivered_at`, `read_at`, `failed_at`                               | widening the `delivery` check | SQLite cannot alter a `CHECK` without rebuilding the table                                                      |
| Example data only through `npm run seed:demo` with chosen credentials            | default account               | No published password exists on any installation                                                                |

There is no Cloudflare D1 or `wrangler.toml` in this project: it runs on Node with a local
SQLite file, so there is no database id to configure.

Not covered: plans are charged and recorded, but their limits (people per plan) are not
enforced by the application.

## Name and audience

| Decision                                                                  | Instead of                       | Why                                                                                                                     |
| ------------------------------------------------------------------------- | -------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Trivon in every visible text; old identifiers kept                        | renaming paths, services, tables | Renaming `data/alba.sqlite`, `/etc/alba`, volumes or the cookie would break running installations                       |
| New accounts write `assistant_name` explicitly                            | a new migration                  | The column default in `0001_init.sql` still says Alba; applied migrations are not edited and saved names stay untouched |
| Positioning for tourism, hospitality and businesses with foreign clients  | any small service business       | Three languages and a handoff to a person matter most where the client writes from abroad                               |
| Twilight blue only on the night background, base surface and its own chip | using it on every surface        | On `#262A52` it falls below 4.5:1                                                                                       |
