import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.ts';

/**
 * Built-in, file-based database layer (SQLite via better-sqlite3).
 *
 * There is NO external database server to install or run — the entire dataset
 * lives in a single file (config.dbFile). This module exposes the SAME small
 * interface the rest of the app already used for MySQL (`pool.query` returning
 * `[rows]`, `withTransaction`, `insertId`, and an `ER_DUP_ENTRY` error code) so
 * the route handlers did not have to change. MySQL-specific SQL is translated
 * to SQLite at runtime by `translate()` below.
 */

// Ensure the containing folder exists, then open (and keep) one connection.
fs.mkdirSync(path.dirname(config.dbFile), { recursive: true });
const db = new Database(config.dbFile);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

/** Translate the handful of MySQL-isms used in queries into SQLite syntax. */
function translate(sql: string): string {
  return sql
    // Row locking has no equivalent (single connection) — strip it.
    .replace(/\bFOR UPDATE\b/gi, '')
    // DATE_SUB(CURDATE(), INTERVAL n DAY) → date('now', '-n day')
    .replace(/DATE_SUB\(\s*CURDATE\(\)\s*,\s*INTERVAL\s+(\d+)\s+DAY\s*\)/gi,
      (_m, n) => `date('now','localtime','-${n} day')`)
    // MONTH()/YEAR() of the current date
    .replace(/MONTH\(\s*CURDATE\(\)\s*\)/gi, "strftime('%m','now','localtime')")
    .replace(/YEAR\(\s*CURDATE\(\)\s*\)/gi, "strftime('%Y','now','localtime')")
    // MONTH()/YEAR() of a simple column expression
    .replace(/MONTH\(\s*([a-zA-Z_][\w.]*)\s*\)/gi, "strftime('%m', $1)")
    .replace(/YEAR\(\s*([a-zA-Z_][\w.]*)\s*\)/gi, "strftime('%Y', $1)")
    // Current date / timestamp helpers
    .replace(/\bNOW\(\)/gi, "datetime('now','localtime')")
    .replace(/\bCURDATE\(\)/gi, "date('now','localtime')");
}

/** better-sqlite3 only binds numbers/strings/bigint/buffer/null. Coerce the rest. */
function sanitize(params: any[]): any[] {
  return params.map((p) => {
    if (p === undefined) return null;
    if (typeof p === 'boolean') return p ? 1 : 0;
    return p;
  });
}

function isReadQuery(sql: string): boolean {
  return /^\s*(select|with|pragma)/i.test(sql);
}

/** Remap SQLite constraint errors so existing `ER_DUP_ENTRY` checks keep working. */
function remapError(err: any): any {
  if (typeof err?.code === 'string' &&
      (err.code === 'SQLITE_CONSTRAINT_UNIQUE' || err.code === 'SQLITE_CONSTRAINT_PRIMARYKEY')) {
    err.code = 'ER_DUP_ENTRY';
  }
  return err;
}

/**
 * mysql2-compatible query: returns a tuple whose first element is either the
 * rows array (reads) or a result object exposing `insertId`/`affectedRows`
 * (writes).
 */
export async function poolQuery(sql: string, params: any[] = []): Promise<[any, any]> {
  const text = translate(sql);
  const args = sanitize(params);
  try {
    const stmt = db.prepare(text);
    if (isReadQuery(text)) {
      return [stmt.all(...args), undefined];
    }
    const info = stmt.run(...args);
    return [{ insertId: Number(info.lastInsertRowid), affectedRows: info.changes }, undefined];
  } catch (err) {
    throw remapError(err);
  }
}

/** The route handlers import `pool` and call `pool.query(...)`. */
export const pool = {
  query: poolQuery,
  /** Execute a batch script of multiple statements (used by the setup script). */
  exec: (sql: string) => db.exec(sql),
  raw: db,
};

/** Convenience helper for parameterised queries returning rows. */
export async function query<T = any>(sql: string, params: any[] = []): Promise<T[]> {
  const [rows] = await poolQuery(sql, params);
  return rows as T[];
}

/**
 * Run a set of statements inside a single transaction. The callback receives a
 * connection-like object with the same `.query` signature.
 *
 * Because better-sqlite3 is synchronous and shares ONE connection, two
 * overlapping transactions would otherwise interleave their BEGIN/COMMIT and
 * trigger "cannot start a transaction within a transaction". We serialize
 * transactions through a simple promise-chain mutex so each runs to completion
 * before the next begins.
 */
let txChain: Promise<unknown> = Promise.resolve();

export async function withTransaction<T>(
  fn: (conn: { query: typeof poolQuery }) => Promise<T>,
): Promise<T> {
  const run = async (): Promise<T> => {
    db.exec('BEGIN');
    try {
      const result = await fn({ query: poolQuery });
      db.exec('COMMIT');
      return result;
    } catch (err) {
      if (db.inTransaction) db.exec('ROLLBACK');
      throw remapError(err);
    }
  };
  // Queue behind any in-flight transaction, regardless of its outcome.
  const result = txChain.then(run, run);
  // Keep the chain alive but never let a rejection break the queue.
  txChain = result.catch(() => undefined);
  return result;
}
