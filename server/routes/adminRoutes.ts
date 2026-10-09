import { Router } from 'express';
import { pool } from '../db.ts';
import { requireAuth, requireAdmin, requireAnyRole, asyncHandler } from '../middleware.ts';
import { recordAudit } from '../audit.ts';
import { refreshOperationalState } from '../operational.ts';

export const adminRoutes = Router();
adminRoutes.use(requireAuth);

// ── Company settings ─────────────────────────────────────────────────────────

/** GET /api/settings — company settings (any authenticated user). */
adminRoutes.get(
  '/settings',
  asyncHandler(async (_req, res) => {
    const [[settings]] = (await pool.query('SELECT * FROM company_settings WHERE id = 1')) as any;
    res.json(settings ?? {});
  }),
);

/** PATCH /api/settings — admin updates company settings. */
adminRoutes.patch(
  '/settings',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const allowed = ['company_name','address','phone','email','currency','financial_year_start','receipt_prefix','default_commission_pct'];
    const fields: string[] = [];
    const params: any[] = [];
    for (const key of allowed) {
      if (req.body?.[key] !== undefined) { fields.push(`${key} = ?`); params.push(req.body[key]); }
    }
    if (!fields.length) return res.status(400).json({ error: 'No fields to update' });
    await pool.query(`UPDATE company_settings SET ${fields.join(', ')} WHERE id = 1`, params);
    await recordAudit({ actorId: req.user!.sub, action: 'UPDATE', module: 'settings', recordId: 1 });
    res.json({ ok: true });
  }),
);

// ── Notifications ─────────────────────────────────────────────────────────────

/** GET /api/notifications — current user's notifications + broadcasts. */
adminRoutes.get(
  '/notifications',
  asyncHandler(async (req, res) => {
    await refreshOperationalState();
    const rows = await pool
      .query(
        'SELECT * FROM notification WHERE user_id = ? OR user_id IS NULL ORDER BY created_at DESC LIMIT 100',
        [req.user!.sub],
      )
      .then(([r]) => r);
    res.json(rows);
  }),
);

/** PATCH /api/notifications/:id/read — mark a notification read. */
adminRoutes.patch(
  '/notifications/:id/read',
  requireAnyRole,
  asyncHandler(async (req, res) => {
    // Explicit least-privilege gate (all roles may mark their OWN notifications
    // read); the WHERE clause additionally scopes the update to the caller's
    // own notifications or broadcasts, preventing cross-user tampering.
    await pool.query('UPDATE notification SET is_read = TRUE WHERE id = ? AND (user_id = ? OR user_id IS NULL)', [req.params.id, req.user!.sub]);
    res.json({ ok: true });
  }),
);

// -- Audit log (admin-only) ---------------------------------------------------

/** GET /api/audit -- admin reviews the audit trail. */
adminRoutes.get(
  '/audit',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const { module, from, to } = req.query as Record<string, string>;
    const where: string[] = [];
    const params: any[] = [];
    if (module) { where.push('a.module = ?'); params.push(module); }
    if (from) { where.push('a.created_at >= ?'); params.push(from); }
    if (to) { where.push('a.created_at <= ?'); params.push(to); }
    const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const rows = await pool
      .query(
        `SELECT a.*, u.full_name AS actor_name, u.username AS actor_username
         FROM audit_log a LEFT JOIN users u ON u.id = a.actor_id
         ${clause} ORDER BY a.created_at DESC LIMIT 500`,
        params,
      )
      .then(([r]) => r);
    res.json(rows);
  }),
);
