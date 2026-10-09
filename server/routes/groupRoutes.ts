import { Router } from 'express';
import { pool, withTransaction } from '../db.ts';
import { requireAuth, requireAdmin, requireStaffOrAdmin, asyncHandler } from '../middleware.ts';
import { recordAudit } from '../audit.ts';

export const groupRoutes = Router();
groupRoutes.use(requireAuth);

/** GET /api/groups — list/filter chit groups. */
groupRoutes.get(
  '/',
  asyncHandler(async (req, res) => {
    const status = req.query.status as string | undefined;
    const where = status ? 'WHERE status = ?' : '';
    const params = status ? [status] : [];
    const rows = await pool
      .query(`SELECT * FROM chit_group ${where} ORDER BY start_date DESC`, params)
      .then(([r]) => r);
    res.json(rows);
  }),
);

/** GET /api/groups/:id — group with members and auctions. */
groupRoutes.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const [[group]] = (await pool.query('SELECT * FROM chit_group WHERE id = ?', [req.params.id])) as any;
    if (!group) return res.status(404).json({ error: 'Group not found' });
    const [members] = await pool.query(
      `SELECT m.*, c.full_name AS customer_name, c.customer_code
       FROM membership m JOIN customer c ON c.id = m.customer_id
       WHERE m.group_id = ? ORDER BY m.ticket_number`,
      [req.params.id],
    );
    const [auctions] = await pool.query(
      'SELECT * FROM auction WHERE group_id = ? ORDER BY cycle_number',
      [req.params.id],
    );
    res.json({ group, members, auctions });
  }),
);

/** POST /api/groups — admin creates a chit group. */
groupRoutes.post(
  '/',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const b = req.body ?? {};
    const req_fields = ['group_code','name','chit_value','member_count','installment_amount','duration_months','start_date'];
    for (const f of req_fields) {
      if (b[f] === undefined || b[f] === null || b[f] === '') {
        return res.status(400).json({ error: `${f} is required` });
      }
    }
    const [result] = await pool.query(
      `INSERT INTO chit_group
        (group_code, name, chit_value, member_count, installment_amount, duration_months,
         start_date, end_date, auction_day, auction_frequency, commission_pct, status, description)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        b.group_code, b.name, b.chit_value, b.member_count, b.installment_amount, b.duration_months,
        b.start_date, b.end_date ?? null, b.auction_day ?? null, b.auction_frequency ?? 'monthly',
        b.commission_pct ?? 5.0, b.status ?? 'upcoming', b.description ?? null,
      ],
    );
    const id = (result as any).insertId;
    await recordAudit({ actorId: req.user!.sub, action: 'CREATE', module: 'group', recordId: id });
    res.status(201).json({ id });
  }),
);

/** PATCH /api/groups/:id — admin edits a group (incl. activate/cancel). */
groupRoutes.patch(
  '/:id',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const allowed = ['name','chit_value','member_count','installment_amount','duration_months',
      'start_date','end_date','auction_day','auction_frequency','commission_pct','status','description'];
    const fields: string[] = [];
    const params: any[] = [];
    for (const key of allowed) {
      if (req.body?.[key] !== undefined) { fields.push(`${key} = ?`); params.push(req.body[key]); }
    }
    if (!fields.length) return res.status(400).json({ error: 'No fields to update' });
    params.push(req.params.id);
    await pool.query(`UPDATE chit_group SET ${fields.join(', ')} WHERE id = ?`, params);

    // When a group is cancelled, cascade to its active memberships so they are
    // marked cancelled too. Installments are intentionally left untouched
    // (their status enum has no 'cancelled'); dues from cancelled/completed
    // groups are excluded everywhere by group-status filtering in the
    // collections list, dashboard and reports. History is retained.
    if (req.body?.status === 'cancelled') {
      await pool.query(
        "UPDATE membership SET status = 'cancelled' WHERE group_id = ? AND status IN ('active','prized')",
        [req.params.id],
      );
    }

    await recordAudit({ actorId: req.user!.sub, action: 'UPDATE', module: 'group', recordId: req.params.id, after: { status: req.body?.status } });
    res.json({ ok: true });
  }),
);

// ── Memberships ────────────────────────────────────────────────────────────

/** POST /api/groups/:id/members — staff/admin enroll a customer (ticket). */
groupRoutes.post(
  '/:id/members',
  requireStaffOrAdmin,
  asyncHandler(async (req, res) => {
    const groupId = Number(req.params.id);
    const b = req.body ?? {};
    if (!b.customer_id || !b.ticket_number || !b.membership_code || !b.joining_date) {
      return res.status(400).json({ error: 'customer_id, ticket_number, membership_code and joining_date are required' });
    }
    const [[group]] = (await pool.query('SELECT * FROM chit_group WHERE id = ?', [groupId])) as any;
    if (!group) return res.status(404).json({ error: 'Group not found' });
    if (group.status === 'cancelled' || group.status === 'completed') {
      return res.status(400).json({ error: `Cannot enroll into a ${group.status} group` });
    }

    // Validate the customer exists and is active before enrolling.
    const [[cust]] = (await pool.query('SELECT id, is_active FROM customer WHERE id = ?', [Number(b.customer_id)])) as any;
    if (!cust) return res.status(404).json({ error: `Customer ID ${b.customer_id} does not exist` });
    if (!cust.is_active) return res.status(400).json({ error: 'Customer is inactive and cannot be enrolled' });

    const installmentAmount = Number(b.installment_amount ?? group.installment_amount);
    const cycles = Number(group.duration_months);

    // Derive each cycle's due date from the group's start date and frequency.
    const freqDays: Record<string, number> = { weekly: 7, fortnightly: 14, monthly: 0 };
    const addCycle = (base: Date, n: number): string => {
      const d = new Date(base);
      if (group.auction_frequency === 'monthly' || !group.auction_frequency) {
        d.setMonth(d.getMonth() + n);
        if (group.auction_day) d.setDate(Number(group.auction_day));
      } else {
        d.setDate(d.getDate() + n * (freqDays[group.auction_frequency] ?? 30));
      }
      return d.toISOString().slice(0, 10);
    };
    const startDate = new Date(b.joining_date || group.start_date);

    try {
      const id = await withTransaction(async (conn) => {
        const [result] = await conn.query(
          `INSERT INTO membership
            (membership_code, group_id, customer_id, ticket_number, joining_date, installment_amount, pending_count, status)
           VALUES (?,?,?,?,?,?,?, 'active')`,
          [b.membership_code, groupId, b.customer_id, b.ticket_number, b.joining_date,
           installmentAmount, cycles],
        );
        const membershipId = (result as any).insertId;

        // Auto-generate the full installment schedule so obligations are
        // immediately visible for the member (acceptance criterion #2).
        for (let cycle = 1; cycle <= cycles; cycle++) {
          await conn.query(
            `INSERT INTO installment
              (membership_id, group_id, cycle_number, due_date, base_amount, net_due, status)
             VALUES (?,?,?,?,?,?, 'pending')`,
            [membershipId, groupId, cycle, addCycle(startDate, cycle - 1), installmentAmount, installmentAmount],
          );
        }
        return membershipId;
      });
      await recordAudit({ actorId: req.user!.sub, action: 'CREATE', module: 'membership', recordId: id, after: { cyclesGenerated: cycles } });
      res.status(201).json({ id, installmentsGenerated: cycles });
    } catch (err: any) {
      if (err.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({ error: 'Duplicate ticket number or membership code in this group' });
      }
      if (err.code === 'SQLITE_CONSTRAINT_FOREIGNKEY' || err.code === 'ER_NO_REFERENCED_ROW_2') {
        return res.status(400).json({ error: 'Invalid customer or group reference' });
      }
      throw err;
    }
  }),
);
