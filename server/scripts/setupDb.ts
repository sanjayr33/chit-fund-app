/**
 * Database setup script — run with `npm run db:setup`.
 *
 * Uses the built-in, file-based SQLite database (no external server needed):
 *   1. Executes database/schema.sql (creates all tables in database/chit_fund.db).
 *   2. Inserts the three demo users (admin/staff/agent) with freshly bcrypt-hashed
 *      passwords (never stored in SQL files).
 *   3. Executes database/seed.sql (reference + sample data).
 *
 * Demo credentials (change immediately in any real deployment):
 *   admin / admin123   ·   staff / staff123   ·   agent / agent123
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../config.ts';
import { hashPassword } from '../auth.ts';
import { pool } from '../db.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbDir = path.resolve(__dirname, '../../database');

function readSql(file: string): string {
  return readFileSync(path.join(dbDir, file), 'utf8');
}

async function run() {
  console.log(`→ Using database file: ${config.dbFile}`);

  console.log('→ Applying schema.sql …');
  pool.exec(readSql('schema.sql'));

  console.log('→ Creating demo users with hashed passwords …');
  const demoUsers = [
    { username: 'admin', password: 'admin123', full_name: 'System Administrator', email: 'admin@sunrisechits.example', role: 'admin' },
    { username: 'staff', password: 'staff123', full_name: 'Staff Member', email: 'staff@sunrisechits.example', role: 'staff' },
    { username: 'agent', password: 'agent123', full_name: 'Field Agent', email: 'agent@sunrisechits.example', role: 'agent' },
  ];
  for (const u of demoUsers) {
    const hash = await hashPassword(u.password);
    // Give the demo field agent a sample collection commission rate (2%).
    const commissionPct = u.role === 'agent' ? 2.0 : 0.0;
    await pool.query(
      `INSERT INTO users (username, password_hash, full_name, email, role, is_active, commission_pct)
       VALUES (?,?,?,?,?,1,?)
       ON CONFLICT(username) DO UPDATE SET password_hash = excluded.password_hash, commission_pct = excluded.commission_pct`,
      [u.username, hash, u.full_name, u.email, u.role, commissionPct],
    );
  }

  console.log('→ Applying seed.sql …');
  pool.exec(readSql('seed.sql'));

  console.log('✓ Database setup complete.');
  console.log('  Demo logins:  admin/admin123 · staff/staff123 · agent/agent123');
}

run().catch((err) => {
  console.error('✗ Database setup failed:', err);
  process.exit(1);
});
