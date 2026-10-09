import type { Request, Response, NextFunction } from 'express';
import { verifyToken, type Role, type TokenPayload } from './auth.ts';

// Augment Express Request with the authenticated user.
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: TokenPayload;
    }
  }
}

/**
 * requireAuth — rejects any request without a valid, unexpired bearer token.
 * Every protected route uses this (resolves Gap 10: routes that previously
 * required only authentication now sit behind explicit role checks too).
 */
export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing or malformed Authorization header' });
  }
  try {
    req.user = verifyToken(header.slice(7));
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

/**
 * requireRole — least-privilege gate. Pass the roles allowed to perform the
 * action. UI hiding is NOT sufficient; this enforces it on the server.
 */
export function requireRole(...roles: Role[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions for this action' });
    }
    next();
  };
}

/** Shorthand gates. */
export const requireAdmin = requireRole('admin');
export const requireStaffOrAdmin = requireRole('admin', 'staff');
export const requireAnyRole = requireRole('admin', 'staff', 'agent');

/** Wrap an async route handler so rejected promises reach the error handler. */
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res, next).catch(next);
  };
}

/** Central error handler — avoids leaking internals in production. */
export function errorHandler(err: any, _req: Request, res: Response, _next: NextFunction) {
  // Map common database constraint errors to clear 400s instead of a bare 500.
  if (err?.code === 'SQLITE_CONSTRAINT_FOREIGNKEY' || err?.code === 'ER_NO_REFERENCED_ROW_2') {
    return res.status(400).json({ error: 'Referenced record does not exist (invalid reference).' });
  }
  if (err?.code === 'ER_DUP_ENTRY' || err?.code === 'SQLITE_CONSTRAINT_UNIQUE') {
    return res.status(409).json({ error: 'A record with these details already exists.' });
  }
  const status = err.status ?? 500;
  const message = status === 500 ? 'Internal server error' : err.message;
  if (status === 500) console.error('[error]', err);
  res.status(status).json({ error: message });
}
