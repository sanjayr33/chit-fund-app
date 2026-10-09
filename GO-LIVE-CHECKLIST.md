# Go-Live Checklist — Chit Fund Management System

> **Architecture note:** this project uses a **built-in, file-based SQLite** database (`database/chit_fund.db`) via `better-sqlite3`. There is **no MySQL server**, no DB username/password, and no external database to provision. The original checklist's MySQL item has been replaced accordingly.

Legend: ✅ ready in code · ⚠️ needs a manual check or action · ❌ not present / must be set up · ☐ sign-off

---

## A. Build & boot

| No. | Requirement | Status | Notes |
| --- | --- | --- | --- |
| 1 | Frontend production build succeeds | ⚠️ | Run `npm run build:client` (Vite → `dist/client`). Confirm no TS/ESLint errors. |
| 2 | Backend starts in production mode | ✅ | `npm run build:server` (esbuild → `dist/server/index.js`), then `NODE_ENV=production npm start`. Serves the built SPA. |
| 3 | **Built-in SQLite database initialises** *(replaces "MySQL 8 connection")* | ✅ | `npm run db:setup` creates `database/chit_fund.db`, WAL mode on. No DB server required. |
| 4 | Canonical schema supports Admin, Staff, Agent | ✅ | `schema.sql`: `role CHECK (role IN ('admin','staff','agent'))`. |

## B. Data & secrets

| No. | Requirement | Status | Notes |
| --- | --- | --- | --- |
| 5 | Seed data reviewed | ⚠️ | `seed.sql` is intentionally **blank** (company settings + welcome notification only — no sample customers/groups). Confirm this is what you want in production. |
| 6 | Password hashing secure | ✅ | bcrypt, `BCRYPT_ROUNDS=12` (`auth.ts`). No SHA-256, no plaintext. |
| 7 | Production token secret configured | ⚠️ **ACTION** | Set a long random `JWT_SECRET` in `.env` (`openssl rand -hex 32`). Server **refuses to start** in prod without it. |
| 8 | Fallback credentials & secrets removed | ⚠️ **ACTION** | JWT dev-fallback only triggers when `NODE_ENV≠production`. **Change or delete the demo users** (`admin/admin123`, `staff/staff123`, `agent/agent123`) before go-live. |

## C. Authorization & access

| No. | Requirement | Status | Notes |
| --- | --- | --- | --- |
| 9 | Role-based API authorization verified | ✅ | `requireRole` / `requireAdmin` / `requireStaffOrAdmin` on every mutating route (`middleware.ts`). |
| 10 | Agent customer-data restrictions verified | ✅ | Agents scoped to `assigned_agent_id` in SQL (customers, installments, payments). |

## D. Core workflow (code present — needs test/QA sign-off)

> ⚠️ **There is currently no automated test suite in the repo.** The logic below exists and the critical formulas were hand-verified, but items 11–19 and 25 must be closed by **manual QA** or by adding a test suite (Vitest recommended).

| No. | Requirement | Status | Notes |
| --- | --- | --- | --- |
| 11 | Customer registration & membership | ⚠️ QA | Enrolment auto-generates the full installment schedule. |
| 12 | Payment & installment handling | ⚠️ QA | Transactional; membership rollups update once. |
| 13 | Duplicate payment handling | ✅ code | 60-second idempotency guard + overpayment guard (`paymentRoutes.ts`). |
| 14 | Receipt generation | ✅ code | `GET /payments/:id/receipt` + printable `Receipt.tsx`. |
| 15 | Payment reversal & audit | ✅ code | Admin-only reversal, mandatory reason; audit log records before/after. |
| 16 | Auction & dividend formulas approved | ✅ verified | `domain.ts` math confirmed. **Policy:** auction winner is **excluded** from that cycle's dividend (per owner decision). Per-member amount still divides by full member count. **Needs business sign-off.** |
| 17 | Prize disbursement | ✅ code | Over-disbursement guard; status transitions pending→partial→paid. |
| 18 | Financial reports reconcile | ⚠️ QA | Balance-sheet + collection report endpoints exist; reconcile against issued receipts. |
| 19 | Concurrent payment handling | ⚠️ partial | `withTransaction` serialises via single SQLite connection + promise-chain mutex. No concurrency test yet. |

## E. Security, ops & infra (deployment tasks — not app code)

| No. | Requirement | Status | Notes |
| --- | --- | --- | --- |
| 20 | Input validation & dependency checks | ⚠️ | Required-field, range and overpayment checks present. Run `npm audit` on dependencies. |
| 21 | HTTPS & production network restrictions | ❌ **SET UP** | App does not terminate TLS. Put it behind a reverse proxy (Nginx/Caddy) with HTTPS; restrict inbound to 443. |
| 22 | Automated backups | ❌ **SET UP** | Schedule `sqlite3 database/chit_fund.db ".backup 'backups/chit_fund-$(date +%F).db'"` (keep `-wal`/`-shm` if copying live). Retain 7 daily + 4 weekly off-machine. |
| 23 | Database restoration tested | ⚠️ **ACTION** | Stop server → replace `chit_fund.db` with a backup → restart → verify dashboard totals. Target < 15 min. |
| 24 | Monitoring & error logging | ⚠️ | Currently only `console.error` in the error handler. Add log capture/alerting if required by the operator. |
| 25 | Desktop & mobile acceptance | ⚠️ QA | UI is responsive (Tailwind). Run manual acceptance on both. |

## F. Documentation & approval

| No. | Requirement | Status | Notes |
| --- | --- | --- | --- |
| 26 | Deployment & recovery documented | ✅ | README covers install, build, run, backup, restore (SQLite-accurate). |
| 27 | Business owner approves the release | ☐ | Final human sign-off. |

---

## Must-do before flipping to production

1. **Set **`JWT_SECRET` in `.env` (#7).
2. **Remove/replace the demo users** `admin` / `staff` / `agent` (#8).
3. **Front with HTTPS** (reverse proxy) and lock down the network (#21).
4. **Automate backups** and **test a restore** (#22, #23).
5. **Business sign-off** on the dividend rule (winner excluded) and the release (#16, #27).

## Known gaps to decide on

- **No automated tests** — accept manual QA sign-off, or add a Vitest suite for payments / auctions / dividends / reversals / role access.
- **Monitoring** is minimal (console only) — add aggregation/alerting if the operator needs it.

