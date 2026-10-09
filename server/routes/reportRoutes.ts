import { Router } from 'express';
import { pool } from '../db.ts';
import { requireAuth, requireAdmin, requireStaffOrAdmin, requireAnyRole, asyncHandler } from '../middleware.ts';
import { recordAudit } from '../audit.ts';
import { refreshOverdue } from '../operational.ts';

export const reportRoutes = Router();
reportRoutes.use(requireAuth);

/** GET /api/reports/dashboard — summary counts/totals for the dashboard. */
reportRoutes.get(
  '/dashboard',
  asyncHandler(async (req, res) => {
    await refreshOverdue();
    const isAgent = req.user!.role === 'agent';
    const agentFilter = isAgent ? 'AND c.assigned_agent_id = ?' : '';
    const agentParam = isAgent ? [req.user!.sub] : [];

    const [[collectionToday]] = (await pool.query(
      `SELECT COALESCE(SUM(p.amount),0) AS total, COUNT(*) AS count
       FROM payment p JOIN customer c ON c.id = p.customer_id
       WHERE p.is_reversed = FALSE AND p.payment_date = CURDATE() ${agentFilter}`,
      agentParam,
    )) as any;

    const [[outstanding]] = (await pool.query(
      `SELECT COALESCE(SUM(i.net_due - i.paid_amount),0) AS total
       FROM installment i JOIN membership m ON m.id = i.membership_id
       JOIN customer c ON c.id = m.customer_id
       JOIN chit_group g ON g.id = i.group_id
       WHERE i.status <> 'paid' AND g.status NOT IN ('cancelled','completed') ${agentFilter}`,
      agentParam,
    )) as any;

    const base: any = { collectionToday, outstanding };

    if (!isAgent) {
      const [[groups]] = (await pool.query("SELECT COUNT(*) AS active FROM chit_group WHERE status = 'active'")) as any;
      const [[customers]] = (await pool.query('SELECT COUNT(*) AS total FROM customer WHERE is_active = TRUE')) as any;
      const [[expenseMonth]] = (await pool.query(
        `SELECT COALESCE(SUM(amount),0) AS total FROM expense
         WHERE MONTH(expense_date) = MONTH(CURDATE()) AND YEAR(expense_date) = YEAR(CURDATE())`,
      )) as any;
      base.activeGroups = groups.active;
      base.totalCustomers = customers.total;
      base.expenseThisMonth = expenseMonth.total;
    }
    res.json(base);
  }),
);

/** GET /api/reports/collections?from=&to= — collection report. */
reportRoutes.get(
  '/collections',
  asyncHandler(async (req, res) => {
    const { from, to } = req.query as Record<string, string>;
    const where: string[] = ['p.is_reversed = FALSE'];
    const params: any[] = [];
    if (from) { where.push('p.payment_date >= ?'); params.push(from); }
    if (to) { where.push('p.payment_date <= ?'); params.push(to); }
    if (req.user!.role === 'agent') { where.push('p.collector_id = ?'); params.push(req.user!.sub); }
    const rows = await pool
      .query(
        `SELECT p.payment_date, p.amount, p.mode, p.receipt_number,
                c.full_name AS customer_name, g.name AS group_name, u.full_name AS collector_name
         FROM payment p
         JOIN customer c ON c.id = p.customer_id
         JOIN membership m ON m.id = p.membership_id
         JOIN chit_group g ON g.id = m.group_id
         LEFT JOIN users u ON u.id = p.collector_id
         WHERE ${where.join(' AND ')}
         ORDER BY p.payment_date DESC LIMIT 1000`,
        params,
      )
      .then(([r]) => r);
    res.json(rows);
  }),
);

/** GET /api/reports/balance-sheet — financial summary (staff/admin). */
reportRoutes.get(
  '/balance-sheet',
  requireStaffOrAdmin,
  asyncHandler(async (_req, res) => {
    const [[collections]] = (await pool.query('SELECT COALESCE(SUM(amount),0) AS total FROM payment WHERE is_reversed = FALSE')) as any;
    const [[expenses]] = (await pool.query('SELECT COALESCE(SUM(amount),0) AS total FROM expense')) as any;
    const [[prizes]] = (await pool.query('SELECT COALESCE(SUM(paid_amount),0) AS total FROM prize_payment')) as any;
    const [[outstanding]] = (await pool.query("SELECT COALESCE(SUM(i.net_due - i.paid_amount),0) AS total FROM installment i JOIN chit_group g ON g.id = i.group_id WHERE i.status <> 'paid' AND g.status NOT IN ('cancelled','completed')")) as any;
    res.json({
      totalCollections: collections.total,
      totalExpenses: expenses.total,
      totalPrizeDisbursed: prizes.total,
      totalOutstanding: outstanding.total,
      netPosition: Number(collections.total) - Number(expenses.total) - Number(prizes.total),
    });
  }),
);

// ── Expenses ───────────────────────────────────────────────────────────────

/** GET /api/expenses — list (admin-only; expenses are an Admin responsibility). */
reportRoutes.get(
  '/expenses',
  requireAdmin,
  asyncHandler(async (_req, res) => {
    const rows = await pool.query('SELECT * FROM expense ORDER BY expense_date DESC LIMIT 500').then(([r]) => r);
    res.json(rows);
  }),
);

/** POST /api/expenses — record an expense (admin-only; expenses are an Admin responsibility). */
reportRoutes.post(
  '/expenses',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const b = req.body ?? {};
    if (!b.expense_date || !b.category || !b.amount || !b.mode) {
      return res.status(400).json({ error: 'expense_date, category, amount and mode are required' });
    }
    const [result] = await pool.query(
      `INSERT INTO expense (expense_date, category, description, amount, mode, transaction_ref, remarks, created_by)
       VALUES (?,?,?,?,?,?,?,?)`,
      [b.expense_date, b.category, b.description ?? null, b.amount, b.mode, b.transaction_ref ?? null, b.remarks ?? null, req.user!.sub],
    );
    const id = (result as any).insertId;
    await recordAudit({ actorId: req.user!.sub, action: 'CREATE', module: 'expense', recordId: id });
    res.status(201).json({ id });
  }),
);

// ── Agent collection summary ────────────────────────────────────────────────

/** GET /api/reports/agent-summary — collection & commission summary for agents. */
reportRoutes.get(
  '/agent-summary',
  requireAnyRole,
  asyncHandler(async (req, res) => {
    const agentId = req.user!.role === 'agent' ? req.user!.sub : Number(req.query.agent_id ?? req.user!.sub);
    const [[summary]] = (await pool.query(
      `SELECT COALESCE(SUM(amount),0) AS total_collected, COUNT(*) AS payment_count
       FROM payment WHERE collector_id = ? AND is_reversed = FALSE`,
      [agentId],
    )) as any;

    // Commission summary: the agent's configured commission % applied to the
    // total they have collected (non-reversed). Rate lives on the user record.
    const [[agent]] = (await pool.query(
      'SELECT COALESCE(commission_pct, 0) AS commission_pct FROM users WHERE id = ?',
      [agentId],
    )) as any;
    const commissionPct = Number(agent?.commission_pct ?? 0);
    const totalCollected = Number(summary?.total_collected ?? 0);
    const commissionEarned = Math.round(((totalCollected * commissionPct) / 100 + Number.EPSILON) * 100) / 100;

    const [trend] = await pool.query(
      `SELECT payment_date AS date, COALESCE(SUM(amount),0) AS total
       FROM payment WHERE collector_id = ? AND is_reversed = FALSE
       AND payment_date >= DATE_SUB(CURDATE(), INTERVAL 14 DAY)
       GROUP BY payment_date ORDER BY payment_date`,
      [agentId],
    );
    res.json({
      summary,
      commission: { commission_pct: commissionPct, commission_earned: commissionEarned, base_collected: totalCollected },
      trend,
    });
  }),
);
