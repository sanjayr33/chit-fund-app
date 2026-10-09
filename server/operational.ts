import { pool } from './db.ts';

/**
 * Operational state maintenance (FR-05 overdue logic + FR-09 notifications).
 *
 * SQLite/this app has no background scheduler, so these derived states are
 * refreshed on demand — called when the dashboard or notifications endpoints
 * load. Both operations are idempotent and cheap.
 */

/** Flip past-due, not-fully-paid installments to 'overdue' (FR-05). */
export async function refreshOverdue(): Promise<void> {
  await pool.query(
    `UPDATE installment
        SET status = 'overdue'
      WHERE status IN ('pending','partially_paid')
        AND due_date < date('now','localtime')
        AND group_id IN (SELECT id FROM chit_group WHERE status NOT IN ('cancelled','completed'))`,
  );
}

/**
 * Regenerate the live notification set (FR-09): due-soon, overdue,
 * upcoming auctions, and pending prize payments. Auto-generated rows are
 * tagged so we can replace them without touching manual/general messages.
 */
export async function refreshNotifications(): Promise<void> {
  // Clear previously auto-generated (unread) notices so we don't duplicate.
  await pool.query(
    "DELETE FROM notification WHERE type IN ('due_soon','overdue','auction_soon','prize_pending') AND is_read = FALSE",
  );

  // Due within the next 3 days.
  const [dueSoon] = await pool.query(
    `SELECT COUNT(*) AS c FROM installment
      WHERE status IN ('pending','partially_paid')
        AND due_date BETWEEN date('now','localtime') AND date('now','localtime','+3 day')
        AND group_id IN (SELECT id FROM chit_group WHERE status NOT IN ('cancelled','completed'))`,
  );
  const dueCount = (dueSoon as any[])[0]?.c ?? 0;
  if (dueCount > 0) {
    await pool.query(
      `INSERT INTO notification (user_id, type, title, message)
       VALUES (NULL, 'due_soon', 'Installments due soon', ?)`,
      [`${dueCount} installment(s) are due within the next 3 days.`],
    );
  }

  // Overdue.
  const [overdue] = await pool.query(
    `SELECT COUNT(*) AS c FROM installment WHERE status = 'overdue'
       AND group_id IN (SELECT id FROM chit_group WHERE status NOT IN ('cancelled','completed'))`,
  );
  const overdueCount = (overdue as any[])[0]?.c ?? 0;
  if (overdueCount > 0) {
    await pool.query(
      `INSERT INTO notification (user_id, type, title, message)
       VALUES (NULL, 'overdue', 'Overdue installments', ?)`,
      [`${overdueCount} installment(s) are overdue and need follow-up.`],
    );
  }

  // Upcoming auctions (active groups with an auction_day within the next 5 days).
  const [auctions] = await pool.query(
    `SELECT COUNT(*) AS c FROM chit_group
      WHERE status = 'active' AND auction_day IS NOT NULL
        AND CAST(strftime('%d','now','localtime','+5 day') AS INTEGER) >= auction_day
        AND CAST(strftime('%d','now','localtime') AS INTEGER) <= auction_day`,
  );
  const auctionCount = (auctions as any[])[0]?.c ?? 0;
  if (auctionCount > 0) {
    await pool.query(
      `INSERT INTO notification (user_id, type, title, message)
       VALUES (NULL, 'auction_soon', 'Upcoming auctions', ?)`,
      [`${auctionCount} active group(s) have an auction scheduled soon.`],
    );
  }

  // Pending / partially-paid prize disbursements.
  const [prizes] = await pool.query(
    "SELECT COUNT(*) AS c FROM prize_payment WHERE status IN ('pending','partially_paid')",
  );
  const prizeCount = (prizes as any[])[0]?.c ?? 0;
  if (prizeCount > 0) {
    await pool.query(
      `INSERT INTO notification (user_id, type, title, message)
       VALUES (NULL, 'prize_pending', 'Pending prize payments', ?)`,
      [`${prizeCount} prize payment(s) are pending or partially disbursed.`],
    );
  }
}

/** Convenience: refresh both before serving operational views. */
export async function refreshOperationalState(): Promise<void> {
  await refreshOverdue();
  await refreshNotifications();
}
