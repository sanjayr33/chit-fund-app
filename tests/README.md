# Test Suite — Chit Fund Management System

End-to-end and unit tests that exercise the real Express API against a throwaway
SQLite database (created in a temp folder, deleted after the run). The real
`database/chit_fund.db` is never touched.

## Run

```bash
npm install          # first time — installs vitest + supertest
npm test             # run all tests once
npm run test:watch   # watch mode while developing
```

## What is covered

| File | Proves |
|------|--------|
| `domain.test.ts` | Auction/dividend/commission math, rounding, status derivation (no DB) |
| `auth.test.ts` | Login, bad-password rejection, unauthenticated block, role gates (staff/agent forbidden on admin routes) |
| `agent.test.ts` | Field agent only sees customers assigned to them |
| `duplicate.test.ts` | Identical repeat payment within 60s is rejected (409) |
| `flow.test.ts` | Full chain: create group → register customers → enroll members → generate installments → collect + receipt → overpayment guard → auction (₹80,000 prize, ₹750 dividend) → **apply dividend with winner excluded** → idempotency guard → prize disbursement → payment reversal (admin + reason) → dashboard & balance-sheet reconcile |

## How it works

- `tests/globalSetup.ts` sets `NODE_ENV=test`, points `DB_FILE` at a temp file,
  and sets a test `JWT_SECRET` **before** the app is imported.
- `tests/helpers.ts` rebuilds the schema and seeds the three demo users before
  each test file, and provides `login()` / `auth(token)` helpers.
- `server/app.ts` exports the Express app without calling `listen()`, so
  supertest can drive it in-process. `server/index.ts` imports it to run the
  real server.
