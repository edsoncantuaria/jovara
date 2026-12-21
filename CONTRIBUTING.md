# Contributing to Jovara

Thanks for considering a contribution. This repository is a working product, so the
bar is: everything runs from a clean clone, tests pass, and the UI stays consistent.

## Getting started

```bash
npm ci                      # installs exact dependency versions
npm run dev                 # http://127.0.0.1:8788
npm test                    # unit + integration (Vitest)
npm run check               # typecheck + lint
npm run test:e2e            # Playwright suite, 4 viewport widths
```

No secrets are needed: `npm run test:e2e` and `npm run screenshots` start the app with
local test doubles for OpenRouter, SMTP, WhatsApp and Mercado Pago.

## How to work

1. Fork/branch from `work`, one topic per branch.
2. Keep changes small. One responsibility per file; rule logic in pure modules
   (`src/domain/`), HTTP routes only orchestrate (`src/routes/`).
3. Every behaviour change ships with a test that fails without it.
4. Run `npm run check && npm test && npm run test:e2e` before opening the PR.
5. `npm run format` to keep Prettier happy; CI runs `format:check`.

## Project layout

| Folder                                                   | What lives there                                                         |
| -------------------------------------------------------- | ------------------------------------------------------------------------ |
| `src/domain/`                                            | Pure business rules: schedule math, payment split, bot engine, guardrail |
| `src/data/`                                              | SQLite queries, one file per aggregate                                   |
| `src/services/`                                          | Use cases that combine data + domain                                     |
| `src/routes/`                                            | HTTP handlers; validate input, call services, return JSON                |
| `src/providers/`, `src/ai/`, `src/billing/`, `src/mail/` | Adapters for WhatsApp providers, OpenRouter, Mercado Pago, SMTP          |
| `public/`                                                | Static client: one HTML per screen, vanilla JS, no framework             |
| `test/`, `e2e/`                                          | Vitest suites and Playwright end-to-end flows                            |
| `scripts/`                                               | Demo seed, e2e server, screenshots, code measurements                    |
| `migrations/`                                            | Numbered SQL migrations applied by `src/db/migrate.ts`                   |

## Code style

- TypeScript strict; no `any`, no `@ts-ignore`, no non-null assertions.
- Production files stay under 300 lines (`npm run measure` reports sizes).
- No `console.log` in production code; errors get useful messages, never silenced.
- UI text ships in English, Portuguese and Spanish through `A.L(...)` in `public/js/i18n.js`.
- Animations only use `transform`/`opacity` and respect `prefers-reduced-motion`.
- Destructive actions use the in-product modal, never `alert`/`confirm`/`prompt`.

## Commits

Short imperative subject (`feat: ...`, `fix: ...`, `test: ...`), no AI tool mentions,
no generated-by trailers.

## Reporting bugs

Open an issue with the template, including the command you ran and the observed vs
expected behaviour.
