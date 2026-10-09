import { Router } from 'express';
import { pool, withTransaction } from '../db.ts';
import { requireAuth, requireAdmin, requireAnyRole, asyncHandler } from '../middleware.ts';
import { recordAudit } from '../audit.ts';
import { installmentStatus } from '../domain.ts';
import { refreshOverdue } from '../operational.ts';

export const paymentRoutes = Router();
paymentRoutes.use(requireAuth);

/** GET /api/installments — list dues, filterable by group/membership/status. */
paymentRoutes.get(
  '/installments',
  asyncHandler(async (req, res) => {
    await refreshOverdue();
    const { group_id, membership_id, status } = req.query as Record<string, string>;
    const where: string[] = [];
    const params: any[] = [];
    if (group_id) { where.push('i.group_id = ?'); params.push(group_id); }
    if (membership_id) { where.push('i.membership_id = ?'); params.push(membership_id); }
    if (status) { where.push('i.status = ?'); params.push(status); }
    // Exclude dues from cancelled/completed groups (unless a specific group is requested).
    if (!group_id) { where.push("g.status NOT IN ('cancelled','completed')"); }
    // Field agents only see dues for their assigned customers.
    if (req.user!.role === 'agent') {
      where.push('c.assigned_agent_id = ?');
      params.push(req.user!.sub);
    }
    const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const rows = await pool
      .query(
        `SELECT i.*, m.ticket_number, m.membership_code, c.full_name AS customer_name,
                c.customer_code, g.name AS group_name
         FROM installment i
         JOIN membership m ON m.id = i.membership_id
         JOIN customer c ON c.id = m.customer_id
         JOIN chit_group g ON g.id = i.group_id
         ${clause}
         ORDER BY i.due_date LIMIT 500`,
        params,
      )
      .then(([r]) => r);
    res.json(rows);
  }),
);

/**
 * POST /api/payments — record a collection against an installment.
 * Transactional: inserts the payment, updates installment paid/status, and
 * membership rollups atomically (resolves NFR integrity: balances update once).
 * Allowed for admin, staff, and agent (agents restricted to assigned customers).
 */
paymentRoutes.post(
  '/payments',
  requireAnyRole,
  asyncHandler(async (req, res) => {
    const b = req.body ?? {};
    if (!b.installment_id || !b.amount || !b.payment_date || !b.mode) {
      return res.status(400).json({ error: 'installment_id, amount, payment_date and mode are required' });
    }
    const amount = Number(b.amount);
    if (amount <= 0) return res.status(400).json({ error: 'amount must be positive' });

    const result = await withTransaction(async (conn) => {
      const [[inst]] = (await conn.query(
        `SELECT i.*, m.customer_id, c.assigned_agent_id
         FROM installment i
         JOIN membership m ON m.id = i.membership_id
         JOIN customer c ON c.id = m.customer_id
         WHERE i.id = ? FOR UPDATE`,
        [b.installment_id],
      )) as any;
      if (!inst) throw Object.assign(new Error('Installment not found'), { status: 404 });

      if (req.user!.role === 'agent' && inst.assigned_agent_id !== req.user!.sub) {
        throw Object.assign(new Error('This collection is not assigned to you'), { status: 403 });
      }

      // Duplicate-submission guard (idempotency): reject an identical payment
      // — same installment, amount, collector and payment date — recorded within
      // the last 60 seconds. This stops a rapid double-click (or a retried
      // request) from collecting the same money twice. Because withTransaction
      // serializes transactions through a single connection, this check-then-
      // insert is atomic: two near-simultaneous clicks cannot both pass.
      const [[dupe]] = (await conn.query(
        `SELECT id FROM payment
          WHERE installment_id = ? AND amount = ? AND collector_id = ? AND payment_date = ?
            AND is_reversed = 0
            AND created_at >= datetime('now','localtime','-60 seconds')
          LIMIT 1`,
        [b.installment_id, amount, req.user!.sub, b.payment_date],
      )) as any;
      if (dupe) {
        throw Object.assign(
          new Error('A matching payment was just recorded moments ago. If this is intentional, please retry in a minute.'),
          { status: 409 },
        );
      }

      const previousBalance = Number(inst.net_due) - Number(inst.paid_amount);

      // Overpayment guard: a single collection may never exceed the outstanding
      // balance of the installment. This blocks fat-finger entries (e.g. 50,000
      // typed instead of 5,000). Correcting a genuine mistake is done via an
      // admin reversal, not by over-collecting.
      if (amount > previousBalance) {
        throw Object.assign(
          new Error(`Amount (${amount}) exceeds the outstanding balance (${previousBalance}) for this installment`),
          { status: 400 },
        );
      }

      const newPaid = Number(inst.paid_amount) + amount;
      const remainingBalance = Math.max(Number(inst.net_due) - newPaid, 0);
      const newStatus = installmentStatus(Number(inst.net_due), newPaid, inst.due_date);

      // Generate a unique receipt number.
      const [[settings]] = (await conn.query('SELECT receipt_prefix FROM company_settings WHERE id = 1')) as any;
      const prefix = settings?.receipt_prefix ?? 'RCPT';
      const receiptNumber = `${prefix}-${Date.now()}-${inst.id}`;

      const [payRes] = await conn.query(
        `INSERT INTO payment
          (receipt_number, installment_id, membership_id, customer_id, amount,
           previous_balance, remaining_balance, payment_date, mode, transaction_ref, collector_id, remarks)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
        [receiptNumber, inst.id, inst.membership_id, inst.customer_id, amount,
         previousBalance, remainingBalance, b.payment_date, b.mode, b.transaction_ref ?? null,
         req.user!.sub, b.remarks ?? null],
      );

      await conn.query(
        'UPDATE installment SET paid_amount = ?, status = ? WHERE id = ?',
        [newPaid, newStatus, inst.id],
      );

      // Roll up membership paid totals and counts.
      await conn.query(
        `UPDATE membership SET
           paid_amount = (SELECT COALESCE(SUM(paid_amount),0) FROM installment WHERE membership_id = membership.id),
           paid_count  = (SELECT COUNT(*) FROM installment WHERE membership_id = membership.id AND status = 'paid'),
           pending_count = (SELECT COUNT(*) FROM installment WHERE membership_id = membership.id AND status <> 'paid')
         WHERE id = ?`,
        [inst.membership_id],
      );

      return { paymentId: (payRes as any).insertId, receiptNumber, remainingBalance, newStatus };
    });

    await recordAudit({ actorId: req.user!.sub, action: 'CREATE', module: 'payment', recordId: result.paymentId, after: { amount, installment_id: b.installment_id } });
    res.status(201).json(result);
  }),
);

/** GET /api/payments/:id/receipt — receipt detail for printing. */
paymentRoutes.get(
  '/payments/:id/receipt',
  asyncHandler(async (req, res) => {
    const [[row]] = (await pool.query(
      `SELECT p.*, c.full_name AS customer_name, c.customer_code,
              m.ticket_number, m.membership_code, g.name AS group_name, g.group_code,
              i.cycle_number, u.full_name AS collector_name
       FROM payment p
       JOIN customer c ON c.id = p.customer_id
       JOIN membership m ON m.id = p.membership_id
       JOIN chit_group g ON g.id = m.group_id
       JOIN installment i ON i.id = p.installment_id
       LEFT JOIN users u ON u.id = p.collector_id
       WHERE p.id = ?`,
      [req.params.id],
    )) as any;
    if (!row) return res.status(404).json({ error: 'Payment not found' });
    res.json(row);
  }),
);

/**
 * POST /api/payments/:id/reverse — admin-only reversal with mandatory reason.
 * History is preserved (is_reversed flag + reason), never hard-deleted.
 */
paymentRoutes.post(
  '/payments/:id/reverse',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const reason = (req.body?.reason as string | undefined)?.trim();
    if (!reason) return res.status(400).json({ error: 'A reversal reason is required' });

    await withTransaction(async (conn) => {
      const [[pay]] = (await conn.query('SELECT * FROM payment WHERE id = ? FOR UPDATE', [req.params.id])) as any;
      if (!pay) throw Object.assign(new Error('Payment not found'), { status: 404 });
      if (pay.is_reversed) throw Object.assign(new Error('Payment already reversed'), { status: 409 });

      await conn.query(
        `UPDATE payment SET is_reversed = TRUE, reversal_reason = ?, reversed_by = ?, reversed_at = NOW()
         WHERE id = ?`,
        [reason, req.user!.sub, req.params.id],
      );

      const [[inst]] = (await conn.query('SELECT * FROM installment WHERE id = ? FOR UPDATE', [pay.installment_id])) as any;
      const newPaid = Math.max(Number(inst.paid_amount) - Number(pay.amount), 0);
      const newStatus = installmentStatus(Number(inst.net_due), newPaid, inst.due_date);
      await conn.query('UPDATE installment SET paid_amount = ?, status = ? WHERE id = ?', [newPaid, newStatus, inst.id]);

      await conn.query(
        `UPDATE membership SET
           paid_amount = (SELECT COALESCE(SUM(paid_amount),0) FROM installment WHERE membership_id = membership.id),
           paid_count  = (SELECT COUNT(*) FROM installment WHERE membership_id = membership.id AND status = 'paid'),
           pending_count = (SELECT COUNT(*) FROM installment WHERE membership_id = membership.id AND status <> 'paid')
         WHERE id = ?`,
        [pay.membership_id],
      );

      await recordAudit({
        actorId: req.user!.sub, action: 'REVERSE', module: 'payment',
        recordId: req.params.id, before: { paid: inst.paid_amount }, after: { paid: newPaid }, reason,
      });
    });

    res.json({ ok: true });
  }),
);
