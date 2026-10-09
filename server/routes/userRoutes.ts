import { Router } from 'express';
import { pool } from '../db.ts';
import { hashPassword } from '../auth.ts';
import { requireAuth, requireAdmin, asyncHandler } from '../middleware.ts';
import { recordAudit } from '../audit.ts';

export const userRoutes = Router();

// All user administration is admin-only.
userRoutes.use(requireAuth, requireAdmin);

/** GET /api/users — list all users (no password hashes). */
userRoutes.get(
  '/',
  asyncHandler(async (_req, res) => {
    const rows = await pool
      .query(
        `SELECT id, username, full_name, email, phone, role, is_active, commission_pct, created_at
         FROM users ORDER BY role, full_name`,
      )
      .then(([r]) => r);
    res.json(rows);
  }),
);

/** POST /api/users — create a user with a hashed password. */
userRoutes.post(
  '/',
  asyncHandler(async (req, res) => {
    const { username, password, full_name, email, phone, role, commission_pct } = req.body ?? {};
    if (!username || !password || !full_name || !role) {
      return res.status(400).json({ error: 'username, password, full_name and role are required' });
    }
    if (!['admin', 'staff', 'agent'].includes(role)) {
      return res.status(400).json({ error: 'role must be admin, staff or agent' });
    }
    const hash = await hashPassword(password);
    const [result] = await pool.query(
      `INSERT INTO users (username, password_hash, full_name, email, phone, role, commission_pct)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [username, hash, full_name, email ?? null, phone ?? null, role, Number(commission_pct ?? 0)],
    );
    const id = (result as any).insertId;
    await recordAudit({ actorId: req.user!.sub, action: 'CREATE', module: 'user', recordId: id, after: { username, role } });
    res.status(201).json({ id });
  }),
);

/** PATCH /api/users/:id — update profile/role/active; optional password reset. */
userRoutes.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const { full_name, email, phone, role, is_active, password, commission_pct } = req.body ?? {};

    // Validate role enum on edit (parity with user creation).
    if (role !== undefined && !['admin', 'staff', 'agent'].includes(role)) {
      return res.status(400).json({ error: 'role must be admin, staff or agent' });
    }

    // Self-account protection: an admin must not lock themselves out by
    // deactivating or demoting their own account. This keeps the acting admin
    // able to continue administering the system.
    const isSelf = Number(req.params.id) === req.user!.sub;
    if (isSelf && is_active !== undefined && !is_active) {
      return res.status(400).json({ error: 'You cannot deactivate your own account' });
    }
    if (isSelf && role !== undefined && role !== 'admin') {
      return res.status(400).json({ error: 'You cannot change your own role away from admin' });
    }

    const fields: string[] = [];
    const params: any[] = [];
    if (full_name !== undefined) { fields.push('full_name = ?'); params.push(full_name); }
    if (email !== undefined) { fields.push('email = ?'); params.push(email); }
    if (phone !== undefined) { fields.push('phone = ?'); params.push(phone); }
    if (role !== undefined) { fields.push('role = ?'); params.push(role); }
    if (is_active !== undefined) { fields.push('is_active = ?'); params.push(!!is_active); }
    if (commission_pct !== undefined) { fields.push('commission_pct = ?'); params.push(Number(commission_pct)); }
    if (password) { fields.push('password_hash = ?'); params.push(await hashPassword(password)); }
    if (!fields.length) return res.status(400).json({ error: 'No fields to update' });
    params.push(req.params.id);
    await pool.query(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, params);
    await recordAudit({ actorId: req.user!.sub, action: 'UPDATE', module: 'user', recordId: req.params.id });
    res.json({ ok: true });
  }),
);
