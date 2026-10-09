-- ============================================================================
-- Chit Fund Management System — Built-in SQLite Schema
-- ----------------------------------------------------------------------------
-- This project uses a built-in, file-based database (SQLite). There is NO
-- external database server to install. Running `npm run db:setup` executes this
-- file to create the single database file at database/chit_fund.db.
--
-- Design notes:
--   • Roles are admin | staff | agent (CHECK constraints enforce enums).
--   • Money is stored as NUMERIC with 2-decimal values handled in app code.
--   • Unique constraints enforce ticket/auction scope.
--   • `updated_at` columns are maintained by AFTER UPDATE triggers.
-- ============================================================================

PRAGMA foreign_keys = ON;

-- Drop in reverse-dependency order (safe re-run during development) ----------
DROP TABLE IF EXISTS audit_log;
DROP TABLE IF EXISTS notification;
DROP TABLE IF EXISTS expense;
DROP TABLE IF EXISTS prize_disbursement;
DROP TABLE IF EXISTS prize_payment;
DROP TABLE IF EXISTS dividend;
DROP TABLE IF EXISTS auction;
DROP TABLE IF EXISTS payment;
DROP TABLE IF EXISTS installment;
DROP TABLE IF EXISTS membership;
DROP TABLE IF EXISTS chit_group;
DROP TABLE IF EXISTS customer;
DROP TABLE IF EXISTS company_settings;
DROP TABLE IF EXISTS users;

-- ---------------------------------------------------------------------------
-- 1. Users (admin | staff | agent)
-- ---------------------------------------------------------------------------
CREATE TABLE users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  username      TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name     TEXT NOT NULL,
  email         TEXT UNIQUE,
  phone         TEXT,
  role          TEXT NOT NULL CHECK (role IN ('admin','staff','agent')),
  is_active     INTEGER NOT NULL DEFAULT 1,
  commission_pct NUMERIC NOT NULL DEFAULT 0.00,  -- agent collection commission %
  created_at    TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_active ON users(is_active);

-- ---------------------------------------------------------------------------
-- 2. Company settings (single row, id = 1)
-- ---------------------------------------------------------------------------
CREATE TABLE company_settings (
  id                     INTEGER PRIMARY KEY CHECK (id = 1),
  company_name           TEXT NOT NULL DEFAULT 'My Chit Fund',
  address                TEXT,
  phone                  TEXT,
  email                  TEXT,
  currency               TEXT NOT NULL DEFAULT 'INR',
  financial_year_start   TEXT,
  receipt_prefix         TEXT NOT NULL DEFAULT 'RCPT',
  default_commission_pct NUMERIC NOT NULL DEFAULT 5.00,
  updated_at             TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);

-- ---------------------------------------------------------------------------
-- 3. Customer
-- ---------------------------------------------------------------------------
CREATE TABLE customer (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_code     TEXT NOT NULL UNIQUE,
  full_name         TEXT NOT NULL,
  phone             TEXT NOT NULL,
  email             TEXT,
  address           TEXT,
  id_proof_type     TEXT,
  id_proof_number   TEXT,
  nominee_name      TEXT,
  nominee_phone     TEXT,
  coapplicant_name  TEXT,
  coapplicant_phone TEXT,
  assigned_agent_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  joining_date      TEXT NOT NULL,
  is_active         INTEGER NOT NULL DEFAULT 1,
  created_by        INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at        TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  updated_at        TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);
CREATE INDEX idx_customer_name ON customer(full_name);
CREATE INDEX idx_customer_agent ON customer(assigned_agent_id);
CREATE INDEX idx_customer_active ON customer(is_active);

-- ---------------------------------------------------------------------------
-- 4. Chit group
-- ---------------------------------------------------------------------------
CREATE TABLE chit_group (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  group_code         TEXT NOT NULL UNIQUE,
  name               TEXT NOT NULL,
  chit_value         NUMERIC NOT NULL,
  member_count       INTEGER NOT NULL,
  installment_amount NUMERIC NOT NULL,
  duration_months    INTEGER NOT NULL,
  start_date         TEXT NOT NULL,
  end_date           TEXT,
  auction_day        INTEGER,
  auction_frequency  TEXT NOT NULL DEFAULT 'monthly' CHECK (auction_frequency IN ('monthly','weekly','fortnightly')),
  commission_pct     NUMERIC NOT NULL DEFAULT 5.00,
  status             TEXT NOT NULL DEFAULT 'upcoming' CHECK (status IN ('upcoming','active','completed','cancelled')),
  description        TEXT,
  created_at         TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  updated_at         TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);
CREATE INDEX idx_group_status ON chit_group(status);

-- ---------------------------------------------------------------------------
-- 5. Membership (ticket)
-- ---------------------------------------------------------------------------
CREATE TABLE membership (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  membership_code    TEXT NOT NULL UNIQUE,
  group_id           INTEGER NOT NULL REFERENCES chit_group(id) ON DELETE RESTRICT,
  customer_id        INTEGER NOT NULL REFERENCES customer(id) ON DELETE RESTRICT,
  ticket_number      INTEGER NOT NULL,
  joining_date       TEXT NOT NULL,
  installment_amount NUMERIC NOT NULL,
  paid_count         INTEGER NOT NULL DEFAULT 0,
  pending_count      INTEGER NOT NULL DEFAULT 0,
  paid_amount        NUMERIC NOT NULL DEFAULT 0.00,
  status             TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','prized','completed','cancelled')),
  created_at         TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  updated_at         TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  UNIQUE (group_id, ticket_number)
);
CREATE INDEX idx_membership_customer ON membership(customer_id);
CREATE INDEX idx_membership_status ON membership(status);

-- ---------------------------------------------------------------------------
-- 6. Installment (due)
-- ---------------------------------------------------------------------------
CREATE TABLE installment (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  membership_id      INTEGER NOT NULL REFERENCES membership(id) ON DELETE CASCADE,
  group_id           INTEGER NOT NULL REFERENCES chit_group(id) ON DELETE RESTRICT,
  cycle_number       INTEGER NOT NULL,
  due_date           TEXT NOT NULL,
  base_amount        NUMERIC NOT NULL,
  dividend_deduction NUMERIC NOT NULL DEFAULT 0.00,
  net_due            NUMERIC NOT NULL,
  paid_amount        NUMERIC NOT NULL DEFAULT 0.00,
  status             TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','partially_paid','paid','overdue')),
  created_at         TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  updated_at         TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  UNIQUE (membership_id, cycle_number)
);
CREATE INDEX idx_installment_status ON installment(status);
CREATE INDEX idx_installment_due ON installment(due_date);

-- ---------------------------------------------------------------------------
-- 7. Payment
-- ---------------------------------------------------------------------------
CREATE TABLE payment (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  receipt_number    TEXT NOT NULL UNIQUE,
  installment_id    INTEGER NOT NULL REFERENCES installment(id) ON DELETE RESTRICT,
  membership_id     INTEGER NOT NULL REFERENCES membership(id) ON DELETE RESTRICT,
  customer_id       INTEGER NOT NULL REFERENCES customer(id) ON DELETE RESTRICT,
  amount            NUMERIC NOT NULL,
  previous_balance  NUMERIC NOT NULL DEFAULT 0.00,
  remaining_balance NUMERIC NOT NULL DEFAULT 0.00,
  payment_date      TEXT NOT NULL,
  mode              TEXT NOT NULL CHECK (mode IN ('cash','upi','bank_transfer','cheque','other')),
  transaction_ref   TEXT,
  collector_id      INTEGER REFERENCES users(id) ON DELETE SET NULL,
  remarks           TEXT,
  is_reversed       INTEGER NOT NULL DEFAULT 0,
  reversal_reason   TEXT,
  reversed_by       INTEGER REFERENCES users(id) ON DELETE SET NULL,
  reversed_at       TEXT,
  created_at        TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);
CREATE INDEX idx_payment_date ON payment(payment_date);
CREATE INDEX idx_payment_collector ON payment(collector_id);
CREATE INDEX idx_payment_customer ON payment(customer_id);

-- ---------------------------------------------------------------------------
-- 8. Auction
-- ---------------------------------------------------------------------------
CREATE TABLE auction (
  id                   INTEGER PRIMARY KEY AUTOINCREMENT,
  group_id             INTEGER NOT NULL REFERENCES chit_group(id) ON DELETE RESTRICT,
  cycle_number         INTEGER NOT NULL,
  auction_date         TEXT NOT NULL,
  winner_membership_id INTEGER REFERENCES membership(id) ON DELETE SET NULL,
  bid_discount         NUMERIC NOT NULL DEFAULT 0.00,
  prize_amount         NUMERIC NOT NULL DEFAULT 0.00,
  commission_amount    NUMERIC NOT NULL DEFAULT 0.00,
  total_dividend       NUMERIC NOT NULL DEFAULT 0.00,
  dividend_per_member  NUMERIC NOT NULL DEFAULT 0.00,
  remarks              TEXT,
  created_by           INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at           TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  updated_at           TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  UNIQUE (group_id, cycle_number)
);

-- ---------------------------------------------------------------------------
-- 9. Dividend
-- ---------------------------------------------------------------------------
CREATE TABLE dividend (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  auction_id        INTEGER NOT NULL UNIQUE REFERENCES auction(id) ON DELETE CASCADE,
  group_id          INTEGER NOT NULL REFERENCES chit_group(id) ON DELETE RESTRICT,
  cycle_number      INTEGER NOT NULL,
  amount_per_member NUMERIC NOT NULL,
  status            TEXT NOT NULL DEFAULT 'calculated' CHECK (status IN ('calculated','confirmed','distributed')),
  distributed_at    TEXT,
  created_at        TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  updated_at        TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);

-- ---------------------------------------------------------------------------
-- 10. Prize payment + disbursement
-- ---------------------------------------------------------------------------
CREATE TABLE prize_payment (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  auction_id    INTEGER NOT NULL UNIQUE REFERENCES auction(id) ON DELETE RESTRICT,
  membership_id INTEGER NOT NULL REFERENCES membership(id) ON DELETE RESTRICT,
  total_prize   NUMERIC NOT NULL,
  paid_amount   NUMERIC NOT NULL DEFAULT 0.00,
  outstanding   NUMERIC NOT NULL,
  status        TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','partially_paid','paid')),
  created_at    TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);

CREATE TABLE prize_disbursement (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  prize_payment_id INTEGER NOT NULL REFERENCES prize_payment(id) ON DELETE CASCADE,
  amount           NUMERIC NOT NULL,
  disbursed_date   TEXT NOT NULL,
  mode             TEXT NOT NULL CHECK (mode IN ('cash','upi','bank_transfer','cheque','other')),
  transaction_ref  TEXT,
  remarks          TEXT,
  created_by       INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at       TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);

-- ---------------------------------------------------------------------------
-- 11. Expense
-- ---------------------------------------------------------------------------
CREATE TABLE expense (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  expense_date    TEXT NOT NULL,
  category        TEXT NOT NULL,
  description     TEXT,
  amount          NUMERIC NOT NULL,
  mode            TEXT NOT NULL CHECK (mode IN ('cash','upi','bank_transfer','cheque','other')),
  transaction_ref TEXT,
  remarks         TEXT,
  created_by      INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at      TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);
CREATE INDEX idx_expense_date ON expense(expense_date);
CREATE INDEX idx_expense_category ON expense(category);

-- ---------------------------------------------------------------------------
-- 12. Notification
-- ---------------------------------------------------------------------------
CREATE TABLE notification (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER REFERENCES users(id) ON DELETE CASCADE,
  type       TEXT NOT NULL CHECK (type IN ('due_soon','overdue','auction_soon','prize_pending','general')),
  title      TEXT NOT NULL,
  message    TEXT NOT NULL,
  is_read    INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);
CREATE INDEX idx_notification_user ON notification(user_id, is_read);

-- ---------------------------------------------------------------------------
-- 13. Audit log
-- ---------------------------------------------------------------------------
CREATE TABLE audit_log (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
  action      TEXT NOT NULL,
  module      TEXT NOT NULL,
  record_id   TEXT,
  before_json TEXT,
  after_json  TEXT,
  reason      TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);
CREATE INDEX idx_audit_module ON audit_log(module);
CREATE INDEX idx_audit_actor ON audit_log(actor_id);
CREATE INDEX idx_audit_created ON audit_log(created_at);

-- ---------------------------------------------------------------------------
-- updated_at maintenance triggers
-- ---------------------------------------------------------------------------
CREATE TRIGGER trg_users_updated      AFTER UPDATE ON users
  BEGIN UPDATE users SET updated_at = datetime('now','localtime') WHERE id = NEW.id; END;
CREATE TRIGGER trg_customer_updated   AFTER UPDATE ON customer
  BEGIN UPDATE customer SET updated_at = datetime('now','localtime') WHERE id = NEW.id; END;
CREATE TRIGGER trg_group_updated      AFTER UPDATE ON chit_group
  BEGIN UPDATE chit_group SET updated_at = datetime('now','localtime') WHERE id = NEW.id; END;
CREATE TRIGGER trg_membership_updated AFTER UPDATE ON membership
  BEGIN UPDATE membership SET updated_at = datetime('now','localtime') WHERE id = NEW.id; END;
CREATE TRIGGER trg_installment_updated AFTER UPDATE ON installment
  BEGIN UPDATE installment SET updated_at = datetime('now','localtime') WHERE id = NEW.id; END;
CREATE TRIGGER trg_auction_updated    AFTER UPDATE ON auction
  BEGIN UPDATE auction SET updated_at = datetime('now','localtime') WHERE id = NEW.id; END;
CREATE TRIGGER trg_dividend_updated   AFTER UPDATE ON dividend
  BEGIN UPDATE dividend SET updated_at = datetime('now','localtime') WHERE id = NEW.id; END;
CREATE TRIGGER trg_prize_updated      AFTER UPDATE ON prize_payment
  BEGIN UPDATE prize_payment SET updated_at = datetime('now','localtime') WHERE id = NEW.id; END;
CREATE TRIGGER trg_settings_updated   AFTER UPDATE ON company_settings
  BEGIN UPDATE company_settings SET updated_at = datetime('now','localtime') WHERE id = NEW.id; END;
