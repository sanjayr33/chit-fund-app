import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

/**
 * Vitest global setup. Creates a throwaway temp directory and points the app's
 * DB_FILE at a fresh SQLite file there, so tests never touch the real
 * database/chit_fund.db. The env vars are set BEFORE any test imports the app,
 * which is when config.ts/db.ts read them.
 */
let tmpDir: string;

export default function setup() {
  tmpDir = mkdtempSync(path.join(tmpdir(), 'chitfund-test-'));
  process.env.NODE_ENV = 'test';
  process.env.DB_FILE = path.join(tmpDir, 'test.db');
  process.env.JWT_SECRET = 'test-secret-not-for-production';
  process.env.BCRYPT_ROUNDS = '4'; // fast hashing for tests

  return () => {
    // Teardown — remove the temp DB directory.
    try { rmSync(tmpDir, { recursive: true, force: true }); } catch { /* ignore */ }
  };
}
