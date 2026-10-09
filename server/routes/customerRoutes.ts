import { Router } from 'express';
import { pool } from '../db.ts';
import { requireAuth, requireStaffOrAdmin, requireAdmin, asyncHandler } from '../middleware.ts';
import { recordAudit } from '../audit.ts';

export const customerRoutes = Router();
customerRoutes.use(requireAuth);

/**
 * GET /api/customers — list/search. Field agents only see customers assigned
 * to them (resolves Gap 10: agent data visibility scoping).
 */
customerRoutes.get(
  '/',
  asyncHandler(async (req, res) => {
    const search = (req.query.search as string | undefined)?.trim();
    const where: string[] = [];
    const params: any[] = [];
    if (req.user!.role === 'agent') {
      where.push('c.assigned_agent_id = ?');
      params.push(req.user!.sub);
    }
    if (search) {
      where.push('(c.full_name LIKE ? OR c.customer_code LIKE ? OR c.phone LIKE ?)');
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const rows = await pool
      .query(`SELECT c.* FROM customer c ${clause} ORDER BY c.full_name LIMIT 200`, params)
      .then(([r]) => r);
    res.json(rows);
  }),
);

/** GET /api/customers/:id — full record with membership & payment history. */
customerRoutes.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const [[customer]] = (await pool.query('SELECT * FROM customer WHERE id = ?', [req.params.id])) as any;
    if (!customer) return res.status(404).json({ error: 'Customer not found' });
    if (req.user!.role === 'agent' && customer.assigned_agent_id !== req.user!.sub) {
      return res.status(403).json({ error: 'This customer is not assigned to you' });
    }
    const [memberships] = await pool.query(
      `SELECT m.*, g.name AS group_name, g.group_code
       FROM membership m JOIN chit_group g ON g.id = m.group_id
       WHERE m.customer_id = ?`,
      [req.params.id],
    );
    const [payments] = await pool.query(
      `SELECT * FROM payment WHERE customer_id = ? AND is_reversed = FALSE
       ORDER BY payment_date DESC LIMIT 100`,
      [req.params.id],
    );
    res.json({ customer, memberships, payments });
  }),
);

/** POST /api/customers — staff or admin register a customer. */
customerRoutes.post(
  '/',
  requireStaffOrAdmin,
  asyncHandler(async (req, res) => {
    const b = req.body ?? {};
    if (!b.customer_code || !b.full_name || !b.phone || !b.joining_date) {
      return res.status(400).json({ error: 'customer_code, full_name, phone and joining_date are required' });
    }
    const [result] = await pool.query(
      `INSERT INTO customer
        (customer_code, full_name, phone, email, address, id_proof_type, id_proof_number,
         nominee_name, nominee_phone, coapplicant_name, coapplicant_phone,
         assigned_agent_id, joining_date, created_by)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        b.customer_code, b.full_name, b.phone, b.email ?? null, b.address ?? null,
        b.id_proof_type ?? null, b.id_proof_number ?? null, b.nominee_name ?? null,
        b.nominee_phone ?? null, b.coapplicant_name ?? null, b.coapplicant_phone ?? null,
        b.assigned_agent_id ?? null, b.joining_date, req.user!.sub,
      ],
    );
    const id = (result as any).insertId;
    await recordAudit({ actorId: req.user!.sub, action: 'CREATE', module: 'customer', recordId: id });
    res.status(201).json({ id });
  }),
);

/** PATCH /api/customers/:id — staff or admin update. */
customerRoutes.patch(
  '/:id',
  requireStaffOrAdmin,
  asyncHandler(async (req, res) => {
    const allowed = ['full_name','phone','email','address','id_proof_type','id_proof_number',
      'nominee_name','nominee_phone','coapplicant_name','coapplicant_phone','assigned_agent_id','is_active'];
    const fields: string[] = [];
    const params: any[] = [];
    for (const key of allowed) {
      if (req.body?.[key] !== undefined) { fields.push(`${key} = ?`); params.push(req.body[key]); }
    }
    if (!fields.length) return res.status(400).json({ error: 'No fields to update' });
    params.push(req.params.id);
    await pool.query(`UPDATE customer SET ${fields.join(', ')} WHERE id = ?`, params);
    await recordAudit({ actorId: req.user!.sub, action: 'UPDATE', module: 'customer', recordId: req.params.id });
    res.json({ ok: true });
  }),
);

/** DELETE /api/customers/:id — admin-only deactivate (soft). */
customerRoutes.delete(
  '/:id',
  requireAdmin,
  asyncHandler(async (req, res) => {
    await pool.query('UPDATE customer SET is_active = FALSE WHERE id = ?', [req.params.id]);
    await recordAudit({ actorId: req.user!.sub, action: 'DELETE', module: 'customer', recordId: req.params.id });
    res.json({ ok: true });
  }),
);
