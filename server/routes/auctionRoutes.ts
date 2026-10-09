import { Router } from 'express';
import { pool, withTransaction } from '../db.ts';
import { requireAuth, requireAdmin, asyncHandler } from '../middleware.ts';
import { recordAudit } from '../audit.ts';
import { computeAuction, prizeStatus } from '../domain.ts';

export const auctionRoutes = Router();
auctionRoutes.use(requireAuth);

/** GET /api/auctions?group_id= — list auctions for a group. */
auctionRoutes.get(
  '/',
  asyncHandler(async (req, res) => {
    const groupId = req.query.group_id as string | undefined;
    const where = groupId ? 'WHERE a.group_id = ?' : '';
    const params = groupId ? [groupId] : [];
    const rows = await pool
      .query(
        `SELECT a.*, m.ticket_number AS winner_ticket, c.full_name AS winner_name
         FROM auction a
         LEFT JOIN membership m ON m.id = a.winner_membership_id
         LEFT JOIN customer c ON c.id = m.customer_id
         ${where} ORDER BY a.cycle_number`,
        params,
      )
      .then(([r]) => r);
    res.json(rows);
  }),
);

/**
 * POST /api/auctions — admin records an auction. Computes prize, commission,
 * total dividend and per-member dividend centrally, then creates the dividend
 * record and the winner's prize obligation. All in one transaction.
 */
auctionRoutes.post(
  '/',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const b = req.body ?? {};
    if (!b.group_id || !b.cycle_number || !b.auction_date || b.bid_discount === undefined) {
      return res.status(400).json({ error: 'group_id, cycle_number, auction_date and bid_discount are required' });
    }

    const result = await withTransaction(async (conn) => {
      const [[group]] = (await conn.query('SELECT * FROM chit_group WHERE id = ? FOR UPDATE', [b.group_id])) as any;
      if (!group) throw Object.assign(new Error('Group not found'), { status: 404 });

      const calc = computeAuction({
        chitValue: Number(group.chit_value),
        bidDiscount: Number(b.bid_discount),
        commissionPct: Number(group.commission_pct),
        memberCount: Number(group.member_count),
      });

      let auctionId: number;
      try {
        const [aRes] = await conn.query(
          `INSERT INTO auction
            (group_id, cycle_number, auction_date, winner_membership_id, bid_discount,
             prize_amount, commission_amount, total_dividend, dividend_per_member, remarks, created_by)
           VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
          [b.group_id, b.cycle_number, b.auction_date, b.winner_membership_id ?? null, b.bid_discount,
           calc.prizeAmount, calc.commissionAmount, calc.totalDividend, calc.dividendPerMember,
           b.remarks ?? null, req.user!.sub],
        );
        auctionId = (aRes as any).insertId;
      } catch (err: any) {
        if (err.code === 'ER_DUP_ENTRY') {
          throw Object.assign(new Error('An auction already exists for this group cycle'), { status: 409 });
        }
        throw err;
      }

      // Dividend record (calculated state).
      await conn.query(
        `INSERT INTO dividend (auction_id, group_id, cycle_number, amount_per_member, status)
         VALUES (?,?,?,?, 'calculated')`,
        [auctionId, b.group_id, b.cycle_number, calc.dividendPerMember],
      );

      // Prize obligation for the winner, if one is set.
      if (b.winner_membership_id) {
        await conn.query(
          `INSERT INTO prize_payment (auction_id, membership_id, total_prize, paid_amount, outstanding, status)
           VALUES (?,?,?,0,?, 'pending')`,
          [auctionId, b.winner_membership_id, calc.prizeAmount, calc.prizeAmount],
        );
        await conn.query("UPDATE membership SET status = 'prized' WHERE id = ?", [b.winner_membership_id]);
      }

      return { auctionId, ...calc };
    });

    await recordAudit({ actorId: req.user!.sub, action: 'CREATE', module: 'auction', recordId: result.auctionId, after: result });
    res.status(201).json(result);
  }),
);

/**
 * POST /api/auctions/:id/apply-dividend — admin confirms the dividend and
 * applies it to each eligible member's next pending installment.
 */
auctionRoutes.post(
  '/:id/apply-dividend',
  requireAdmin,
  asyncHandler(async (req, res) => {
    await withTransaction(async (conn) => {
      const [[auction]] = (await conn.query('SELECT * FROM auction WHERE id = ? FOR UPDATE', [req.params.id])) as any;
      if (!auction) throw Object.assign(new Error('Auction not found'), { status: 404 });
      const perMember = Number(auction.dividend_per_member);

      // Idempotency guard: a dividend may be applied to member dues only ONCE.
      // Without this, calling apply-dividend again would stack another deduction
      // on every member's next due (e.g. 750 -> 1500). We lock the dividend row
      // and refuse if it has already been distributed.
      const [[dividend]] = (await conn.query(
        'SELECT status FROM dividend WHERE auction_id = ? FOR UPDATE',
        [req.params.id],
      )) as any;
      if (dividend && dividend.status === 'distributed') {
        throw Object.assign(
          new Error('Dividend for this auction has already been applied'),
          { status: 409 },
        );
      }

      // Apply to the earliest unpaid installment of each eligible membership in
      // the group. The auction WINNER is excluded from this cycle's dividend —
      // the surplus is shared among the other members only.
      const [members] = (await conn.query(
        `SELECT id FROM membership
          WHERE group_id = ? AND status IN ('active','prized')
            AND (? IS NULL OR id <> ?)`,
        [auction.group_id, auction.winner_membership_id, auction.winner_membership_id],
      )) as any;

      for (const m of members as any[]) {
        const [[inst]] = (await conn.query(
          `SELECT * FROM installment WHERE membership_id = ? AND status IN ('pending','partially_paid','overdue')
           ORDER BY cycle_number LIMIT 1 FOR UPDATE`,
          [m.id],
        )) as any;
        if (!inst) continue;
        const newDeduction = Number(inst.dividend_deduction) + perMember;
        const newNet = Math.max(Number(inst.base_amount) - newDeduction, 0);
        await conn.query(
          'UPDATE installment SET dividend_deduction = ?, net_due = ? WHERE id = ?',
          [newDeduction, newNet, inst.id],
        );
      }

      await conn.query("UPDATE dividend SET status = 'distributed', distributed_at = NOW() WHERE auction_id = ?", [req.params.id]);
      await recordAudit({ actorId: req.user!.sub, action: 'UPDATE', module: 'dividend', recordId: req.params.id, after: { perMember, applied: (members as any[]).length } });
    });
    res.json({ ok: true });
  }),
);

// ── Prize disbursement ───────────────────────────────────────────────────

/** POST /api/auctions/prize/:prizeId/disburse — admin records a disbursement. */
auctionRoutes.post(
  '/prize/:prizeId/disburse',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const b = req.body ?? {};
    if (!b.amount || !b.disbursed_date || !b.mode) {
      return res.status(400).json({ error: 'amount, disbursed_date and mode are required' });
    }
    const amount = Number(b.amount);
    if (amount <= 0) return res.status(400).json({ error: 'amount must be positive' });

    const result = await withTransaction(async (conn) => {
      const [[prize]] = (await conn.query('SELECT * FROM prize_payment WHERE id = ? FOR UPDATE', [req.params.prizeId])) as any;
      if (!prize) throw Object.assign(new Error('Prize payment not found'), { status: 404 });
      const newPaid = Number(prize.paid_amount) + amount;
      if (newPaid > Number(prize.total_prize)) {
        throw Object.assign(new Error('Disbursement exceeds the outstanding prize amount'), { status: 400 });
      }
      const outstanding = Number(prize.total_prize) - newPaid;
      const status = prizeStatus(Number(prize.total_prize), newPaid);

      await conn.query(
        `INSERT INTO prize_disbursement (prize_payment_id, amount, disbursed_date, mode, transaction_ref, remarks, created_by)
         VALUES (?,?,?,?,?,?,?)`,
        [prize.id, amount, b.disbursed_date, b.mode, b.transaction_ref ?? null, b.remarks ?? null, req.user!.sub],
      );
      await conn.query(
        'UPDATE prize_payment SET paid_amount = ?, outstanding = ?, status = ? WHERE id = ?',
        [newPaid, outstanding, status, prize.id],
      );
      return { paid: newPaid, outstanding, status };
    });

    await recordAudit({ actorId: req.user!.sub, action: 'CREATE', module: 'prize_payment', recordId: req.params.prizeId, after: result });
    res.status(201).json(result);
  }),
);
