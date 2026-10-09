# Chit Fund Management System

A single authenticated web application for administering a chit fund business, with
three role-based workspaces: **Admin**, **Staff**, and **Field Agent**. It manages
customers, chit groups, memberships/tickets, installments & collections, auctions,
dividends, prize disbursement, expenses, reporting, notifications, and an audit trail.

Built from `PROJECT_REQUIREMENTS.docx`, with the document's flagged gaps resolved
(canonical 3-role schema, server-side least-privilege authorization, no hardcoded
secrets, centralized financial calculations).

> **Database:** This project uses a **built-in, file-based database (SQLite)** — there
> is **nothing to install or configure**. The entire dataset lives in a single file
> (`database/chit_fund.db`) created by `npm run db:setup`. No MySQL, no server, no
> username/password.

---

## Tech stack

| Layer     | Technology |
|-----------|------------|
| Frontend  | React 19, TypeScript, Vite 6, Tailwind CSS 4, React Router, Lucide icons |
| Backend   | Node.js, TypeScript, Express 4 — REST API under `/api` |
| Database  | **Built-in SQLite** via `better-sqlite3` (single file, transactions) |
| Auth      | JWT (HS256) bearer tokens, **bcrypt** password hashing |
| Dev/build | `tsx` (dev), Vite (client build), esbuild (server bundle) |

---

## Project structure

```
Chit Fund Management System/
├── database/
│   ├── schema.sql          # Canonical SQLite schema (13 entities, 3 roles)
│   └── seed.sql            # Reference + sample data (users created by setup script)
├── server/
│   ├── index.ts            # Express app, route wiring, SPA serving
│   ├── config.ts           # Env config (fails fast on missing prod secrets)
│   ├── db.ts               # SQLite layer (mysql2-compatible interface)
│   ├── auth.ts             # bcrypt + JWT helpers
│   ├── middleware.ts       # requireAuth / requireRole (least-privilege gates)
│   ├── audit.ts            # Audit-log writer
│   ├── domain.ts           # Centralized auction/dividend/status math
│   ├── routes/             # auth, users, customers, groups, payments, auctions,
│   │                       #   reports/expenses, admin (settings/notifications/audit)
│   └── scripts/setupDb.ts  # Creates SQLite schema, hashes demo users, applies seed
├── src/
│   ├── main.tsx, App.tsx   # Entry + role-based router with route guards
│   ├── context/            # AuthContext (token/session)
│   ├── lib/                # api client, types
│   ├── components/         # UI kit, Layout, printable Receipt
│   └── views/
│       ├── shared/         # Dashboard, Customers, Groups, Collections, Expenses, Reports, Notifications
│       ├── admin/          # Auctions, Users, AuditLog, Settings
│       └── agent/          # AgentDashboard, AgentCollections, AgentCustomers
├── package.json, tsconfig.json, vite.config.ts, index.html, .env.example
```

---

## Getting started

> **Only Node.js is required — there is no database to install.** The app uses a
> built-in SQLite file created automatically by the setup step.

### 1. Prerequisites
- Node.js 20+ (that's it)

### 2. Install dependencies
```bash
npm install
```

### 3. (Optional) Configure environment
```bash
cp .env.example .env
```
The defaults work out of the box. For production, set a long random `JWT_SECRET`
in `.env` (e.g. `openssl rand -hex 32`) — the server refuses to start without it
in production. There is **no database password to set**.

### 4. Create and seed the built-in database
```bash
npm run db:setup
```
This creates the SQLite file `database/chit_fund.db`, builds all tables, adds the
three demo users with **bcrypt-hashed** passwords, and loads sample data
(company settings + sample customers/group).

### 5. Run in development
```bash
npm run dev
```
- Client (Vite): http://localhost:5173
- API (Express): http://localhost:4000 (Vite proxies `/api` to it)

### 6. Build & run for production
```bash
npm run build
npm start
```
In production the Express server serves the built SPA from `dist/client`.

---

## Demo accounts

| Role        | Username | Password  | Workspace |
|-------------|----------|-----------|-----------|
| Admin       | `admin`  | `admin123`| Full configuration + oversight |
| Staff       | `staff`  | `staff123`| Customer service & daily operations |
| Field Agent | `agent`  | `agent123`| Simplified field collection |

> Change these immediately in any real deployment.

---

## Business model primer

A **chit group** has a chit value, member count, installment, duration, and foreman
commission. Each cycle every member owes an installment. An **auction** each cycle
picks a winner by **bid discount**; the system computes:

```
commission      = chit_value × commission% / 100
prize_amount    = chit_value − bid_discount          → paid to winner
total_dividend  = bid_discount − commission
dividend/member = total_dividend / member_count      → reduces each member's next due
```

All of this math lives in `server/domain.ts` so rounding is consistent, and the
Admin → Auctions screen shows a live preview before you commit.

---

## Security & integrity highlights (resolving the requirements' gaps)

- **Server-side authorization** on every mutating route via `requireRole` — UI
  hiding is never the only control. Agents are scoped to their assigned customers
  in SQL.
- **No fallback secrets**: DB password and JWT secret come only from the
  environment; production start fails if `JWT_SECRET` is missing.
- **bcrypt** password hashing (configurable rounds) — no SHA-256.
- **Transactional** collections, reversals, auctions and prize disbursements so
  balances update exactly once.
- **Audit log** records actor/action/module/record and before/after values;
  payment reversal requires an admin and a mandatory reason, and history is
  preserved (soft flag, never hard-deleted).
- **Built-in SQLite** persistence — a single file, no server, no JSON failover ambiguity.

---

## API overview (`/api`)

| Area | Endpoints |
|------|-----------|
| Auth | `POST /auth/login`, `GET /auth/me`, `POST /auth/logout` |
| Users (admin) | `GET/POST /users`, `PATCH /users/:id` |
| Customers | `GET/POST /customers`, `GET/PATCH /customers/:id`, `DELETE /customers/:id` (admin) |
| Groups | `GET/POST /groups`, `GET/PATCH /groups/:id`, `POST /groups/:id/members` |
| Collections | `GET /installments`, `POST /payments`, `GET /payments/:id/receipt`, `POST /payments/:id/reverse` (admin) |
| Auctions (admin) | `GET/POST /auctions`, `POST /auctions/:id/apply-dividend`, `POST /auctions/prize/:prizeId/disburse` |
| Reports | `GET /reports/dashboard`, `/reports/collections`, `/reports/balance-sheet`, `/reports/agent-summary` |
| Expenses | `GET/POST /expenses` |
| Admin | `GET/PATCH /settings`, `GET /notifications`, `PATCH /notifications/:id/read`, `GET /audit` (admin) |

---

## Operations & Data Handling (acceptance criterion #8)

### Security
- Passwords hashed with **bcrypt** (configurable rounds); no SHA-256, no plaintext.
- Auth via short-lived **JWT** (HS256, 8h). Secret comes only from the environment —
  the server refuses to start in production without `JWT_SECRET`. No fallback secret.
- **Server-side authorization** on every mutating route (`requireRole`); field agents
  are restricted to their assigned customers in SQL. UI hiding is never the only control.
- Run behind **HTTPS** in production (terminate TLS at a reverse proxy such as Nginx/Caddy).
- Rotate `JWT_SECRET` to invalidate all existing sessions.

### Backup
- The entire dataset is a single SQLite file: `database/chit_fund.db`.
- **Daily backup** recommended. While the app is stopped, copy the file; while running,
  use SQLite's safe online backup:
  ```bash
  sqlite3 database/chit_fund.db ".backup 'backups/chit_fund-$(date +%F).db'"
  ```
- Keep at least 7 daily + 4 weekly copies off-machine (cloud or external disk).
  Because WAL mode is enabled, also retain `-wal`/`-shm` if copying while running.

### Recovery
- **Restore objective:** replace `database/chit_fund.db` with the chosen backup copy
  while the server is stopped, then restart. Target recovery time < 15 minutes.
- Verify after restore by signing in and checking the dashboard totals reconcile
  against the latest receipts.
- To rebuild from scratch (schema + demo data): `npm run db:setup` (destructive).

### Personal-data handling
- Sensitive fields (ID-proof number, nominee, co-applicant/security contact) are stored
  only for registered customers and exposed solely to admin/staff; field agents see
  contact details for their assigned customers only.
- **Retention:** retain customer and financial records for the statutory period required
  by the fund operator's jurisdiction, then purge or anonymise. Confirm exact duration
  with the operator/accountant.
- **Masking:** display ID-proof numbers masked (e.g. `XXXX-XXXX-1234`) in lists; show in
  full only on the detail screen to authorised roles.
- **Deletion:** customer removal is a soft deactivate (preserves financial history and
  audit trail); hard deletion must follow the operator's documented data-retention policy.
- Encrypt backups at rest when stored off-machine.

---

## Notes & next steps

Items intentionally out of scope (per the requirements): customer self-service
portal, online payment gateway, SMS/WhatsApp, automated recurring debit, accounting
integration, KYC provider, and jurisdictional compliance. Before treating this as a
delivery baseline, confirm the exact auction/accounting formulas, eligibility and
rounding rules, reporting/export requirements, and personal-data retention/masking
policy with the fund operator.
