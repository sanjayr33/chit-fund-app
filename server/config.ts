import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Centralised configuration.
 *
 * The app now uses a built-in, file-based SQLite database — there is no
 * external database server to install or configure. The data lives in a single
 * file (default: database/chit_fund.db). Only JWT_SECRET matters for security;
 * in production the server refuses to start without it (no fallback secret).
 */
const __dirname = path.dirname(fileURLToPath(import.meta.url));

function requiredInProd(name: string, fallback: string): string {
  const value = process.env[name];
  if (!value) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(`Missing required environment variable: ${name}`);
    }
    console.warn(`[config] ${name} not set; using insecure development default.`);
    return fallback;
  }
  return value;
}

export const config = {
  env: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT ?? 4000),
  // Absolute path to the SQLite database file.
  dbFile: process.env.DB_FILE
    ? path.resolve(process.env.DB_FILE)
    : path.resolve(__dirname, '../database/chit_fund.db'),
  jwtSecret: requiredInProd('JWT_SECRET', 'dev-only-insecure-secret-change-me'),
  bcryptRounds: Number(process.env.BCRYPT_ROUNDS ?? 12),
  tokenTtlSeconds: 60 * 60 * 8, // 8 hours
} as const;

export const isProd = config.env === 'production';
