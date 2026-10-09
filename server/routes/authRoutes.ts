import { Router } from 'express';
import { pool } from '../db.ts';
import { verifyPassword, signToken } from '../auth.ts';
import { requireAuth, asyncHandler } from '../middleware.ts';
import { recordAudit } from '../audit.ts';

export const authRoutes = Router();

/** POST /api/auth/login — authenticate, reject inactive accounts. */
authRoutes.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { username, password } = req.body ?? {};
    if (!username || !password) {
      return res.status(400).json({ error: 'username and password are required' });
    }
    const rows = await pool
      .query('SELECT * FROM users WHERE username = ? LIMIT 1', [username])
      .then(([r]) => r as any[]);
    const user = rows[0];
    if (!user || !user.is_active) {
      return res.status(401).json({ error: 'Invalid credentials or inactive account' });
    }
    const ok = await verifyPassword(password, user.password_hash);
    if (!ok) return res.status(401).json({ error: 'Invalid credentials' });

    const token = signToken({
      sub: user.id,
      username: user.username,
      role: user.role,
      name: user.full_name,
    });
    await recordAudit({ actorId: user.id, action: 'LOGIN', module: 'auth', recordId: user.id });
    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
        name: user.full_name,
        email: user.email,
      },
    });
  }),
);

/** GET /api/auth/me — return the current user's identity and role. */
authRoutes.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json({ user: req.user });
  }),
);

/** POST /api/auth/logout — stateless; client clears its stored token. */
authRoutes.post('/logout', requireAuth, (_req, res) => {
  res.json({ ok: true });
});
