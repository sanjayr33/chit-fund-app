-- ============================================================================
-- Chit Fund Management System — Seed / reference data (SQLite)
-- ----------------------------------------------------------------------------
-- Demo USER accounts are NOT created here (they need bcrypt-hashed passwords).
-- `server/scripts/setupDb.ts` (run `npm run db:setup`) creates the
-- admin/staff/agent users with hashed passwords, then applies this file for the
-- remaining reference data.
--
-- NOTE: No sample customers or chit groups are seeded — the app starts blank
-- for Customers and Chit Groups so you can create your own.
-- ============================================================================

-- Company settings (single row) --------------------------------------------
INSERT INTO company_settings (id, company_name, address, phone, email, currency, receipt_prefix, default_commission_pct)
VALUES (1, 'Sunrise Chits Pvt Ltd', '12 MG Road, Bengaluru', '+91 80 1234 5678', 'contact@sunrisechits.example', 'INR', 'RCPT', 5.00)
ON CONFLICT(id) DO UPDATE SET company_name = excluded.company_name;

-- Welcome notification ------------------------------------------------------
INSERT INTO notification (user_id, type, title, message)
VALUES (NULL, 'general', 'Welcome', 'Chit Fund Management System seeded successfully.');
