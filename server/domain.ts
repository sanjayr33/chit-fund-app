/**
 * Centralised chit-fund financial calculations (resolves Gap 10: auction &
 * accounting rules must be defined in one place with consistent rounding).
 *
 * All money is handled in paise-free rupee decimals and rounded to 2 places
 * using round-half-up at the final step only.
 *
 * ── Chit auction model ────────────────────────────────────────────────────
 *   chit_value          C   total pooled value for the cycle
 *   bid_discount        D   amount the winner forgoes to win the prize
 *   commission_pct      p   foreman commission (default 5%)
 *
 *   commission      = C * p/100
 *   prize_amount    = C - D                 (what the winner receives, gross)
 *   total_dividend  = D - commission        (surplus distributed to members)
 *   dividend/member = total_dividend / member_count
 *
 * The dividend reduces each member's next installment (net_due).
 */

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export interface AuctionInput {
  chitValue: number;
  bidDiscount: number;
  commissionPct: number;
  memberCount: number;
}

export interface AuctionResult {
  prizeAmount: number;
  commissionAmount: number;
  totalDividend: number;
  dividendPerMember: number;
}

export function computeAuction(input: AuctionInput): AuctionResult {
  const { chitValue, bidDiscount, commissionPct, memberCount } = input;
  if (chitValue <= 0) throw Object.assign(new Error('chitValue must be positive'), { status: 400 });
  if (bidDiscount < 0 || bidDiscount > chitValue) {
    throw Object.assign(new Error('bidDiscount must be between 0 and chitValue'), { status: 400 });
  }
  if (memberCount <= 0) throw Object.assign(new Error('memberCount must be positive'), { status: 400 });

  const commissionAmount = round2((chitValue * commissionPct) / 100);
  const prizeAmount = round2(chitValue - bidDiscount);
  const totalDividend = round2(bidDiscount - commissionAmount);
  const dividendPerMember = round2(Math.max(totalDividend, 0) / memberCount);

  return { prizeAmount, commissionAmount, totalDividend, dividendPerMember };
}

/** Derive installment status from amounts and due date. */
export function installmentStatus(
  netDue: number,
  paidAmount: number,
  dueDate: string,
  today = new Date(),
): 'pending' | 'partially_paid' | 'paid' | 'overdue' {
  if (paidAmount >= netDue && netDue > 0) return 'paid';
  if (paidAmount > 0 && paidAmount < netDue) return 'partially_paid';
  if (new Date(dueDate) < today) return 'overdue';
  return 'pending';
}

/** Derive prize payment status from totals. */
export function prizeStatus(
  totalPrize: number,
  paidAmount: number,
): 'pending' | 'partially_paid' | 'paid' {
  if (paidAmount >= totalPrize && totalPrize > 0) return 'paid';
  if (paidAmount > 0) return 'partially_paid';
  return 'pending';
}
