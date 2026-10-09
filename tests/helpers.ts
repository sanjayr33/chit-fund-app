import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import { app } from '../server/app.ts';
import { pool } from '../server/db.ts';
import { hashPassword } from '../server/auth.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbDir = path.resolve(__dirname, '../database');

/**
 * Rebuild the schema and seed the three demo users into the test database.
 * Called from each test file's beforeAll so every file starts from a clean,
 * known state.
 */
export async function resetDb() {
  const schema = readFileSync(path.join(dbDir, 'schema.sql'), 'utf8');
  pool.exec(schema);

  const demo = [
    { username: 'admin', password: 'admin123', full_name: 'System Administrator', role: 'admin', commission: 0 },
    { username: 'staff', password: 'staff123', full_name: 'Staff Member', role: 'staff', commission: 0 },
    { username: 'agent', password: 'agent123', full_name: 'Field Agent', role: 'agent', commission: 2 },
  ];
  for (const u of demo) {
    const hash = await hashPassword(u.password);
    await pool.query(
      `INSERT INTO users (username, password_hash, full_name, email, role, is_active, commission_pct)
       VALUES (?,?,?,?,?,1,?)
       ON CONFLICT(username) DO UPDATE SET password_hash = excluded.password_hash`,
      [u.username, hash, u.full_name, `${u.username}@test.local`, u.role, u.commission],
    );
  }

  // Minimal company settings row (id = 1) used by receipts/settings.
  await pool.query(
    `INSERT INTO company_settings (id, company_name, receipt_prefix)
     VALUES (1, 'Test Chits', 'RCPT')
     ON CONFLICT(id) DO UPDATE SET company_name = excluded.company_name`,
  );
}

/** Log in and return the bearer token for a role. */
export async function login(username: string, password: string): Promise<string> {
  const res = await request(app).post('/api/auth/login').send({ username, password });
  if (res.status !== 200) {
    throw new Error(`login failed for ${username}: ${res.status} ${JSON.stringify(res.body)}`);
  }
  return res.body.token as string;
}

/** Convenience: an authorized supertest agent factory. */
export function auth(token: string) {
  return {
    get: (url: string) => request(app).get(url).set('Authorization', `Bearer ${token}`),
    post: (url: string) => request(app).post(url).set('Authorization', `Bearer ${token}`),
    patch: (url: string) => request(app).patch(url).set('Authorization', `Bearer ${token}`),
    del: (url: string) => request(app).delete(url).set('Authorization', `Bearer ${token}`),
  };
}
