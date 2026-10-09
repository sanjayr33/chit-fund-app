import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from './config.ts';

export type Role = 'admin' | 'staff' | 'agent';

export interface TokenPayload {
  sub: number;        // user id
  username: string;
  role: Role;
  name: string;
}

/** Hash a plaintext password with bcrypt (adaptive, salted). */
export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, config.bcryptRounds);
}

/** Verify a plaintext password against a stored bcrypt hash. */
export function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

/** Issue a signed JWT for an authenticated user. */
export function signToken(payload: TokenPayload): string {
  return jwt.sign(payload, config.jwtSecret, {
    expiresIn: config.tokenTtlSeconds,
    algorithm: 'HS256',
  });
}

/** Verify and decode a JWT; throws if invalid/expired. */
export function verifyToken(token: string): TokenPayload {
  return jwt.verify(token, config.jwtSecret) as TokenPayload;
}
