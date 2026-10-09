import { describe, it, expect } from 'vitest';
import { computeAuction, installmentStatus, prizeStatus, round2 } from '../server/domain.ts';

describe('auction & dividend math', () => {
  it('computes the ₹1,00,000 / 20-member / 5% example correctly', () => {
    const r = computeAuction({ chitValue: 100000, bidDiscount: 20000, commissionPct: 5, memberCount: 20 });
    expect(r.prizeAmount).toBe(80000);       // chit value − bid
    expect(r.commissionAmount).toBe(5000);   // 5% of chit value
    expect(r.totalDividend).toBe(15000);     // bid − commission
    expect(r.dividendPerMember).toBe(750);   // 15000 / 20
  });

  it('computes the ₹1,00,000 / 10-member / 5% / ₹25,000 bid example', () => {
    const r = computeAuction({ chitValue: 100000, bidDiscount: 25000, commissionPct: 5, memberCount: 10 });
    expect(r.prizeAmount).toBe(75000);
    expect(r.dividendPerMember).toBe(2000);  // (25000 − 5000) / 10
  });

  it('floors dividend per member at zero when the bid is below commission', () => {
    const r = computeAuction({ chitValue: 100000, bidDiscount: 3000, commissionPct: 5, memberCount: 20 });
    expect(r.totalDividend).toBe(-2000);     // recorded, but...
    expect(r.dividendPerMember).toBe(0);     // never negative per member
  });

  it('rejects an out-of-range bid', () => {
    expect(() => computeAuction({ chitValue: 100000, bidDiscount: 200000, commissionPct: 5, memberCount: 20 }))
      .toThrow();
  });

  it('derives installment status correctly', () => {
    expect(installmentStatus(5000, 5000, '2999-01-01')).toBe('paid');
    expect(installmentStatus(5000, 2000, '2999-01-01')).toBe('partially_paid');
    expect(installmentStatus(5000, 0, '2999-01-01')).toBe('pending');
    expect(installmentStatus(5000, 0, '2000-01-01')).toBe('overdue');
  });

  it('derives prize status correctly', () => {
    expect(prizeStatus(80000, 80000)).toBe('paid');
    expect(prizeStatus(80000, 40000)).toBe('partially_paid');
    expect(prizeStatus(80000, 0)).toBe('pending');
  });

  it('rounds half-up to 2 places', () => {
    expect(round2(750.005)).toBe(750.01);
  });
});
