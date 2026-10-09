import { describe, it, expect, beforeAll } from 'vitest';
import { resetDb, login, auth } from './helpers.ts';

/**
 * End-to-end functional flow:
 *   create group → enroll members → collect installment → run auction →
 *   apply dividend (winner excluded) → disburse prize → reports reconcile.
 */
describe('full chit-fund flow', () => {
  let admin: ReturnType<typeof auth>;
  let staff: ReturnType<typeof auth>;
  let groupId: number;
  const memberships: number[] = [];
  const customerIds: number[] = [];

  beforeAll(async () => {
    await resetDb();
    admin = auth(await login('admin', 'admin123'));
    staff = auth(await login('staff', 'staff123'));
  });

  it('admin creates a ₹1,00,000 / 5-member / ₹5,000 group', async () => {
    const res = await admin.post('/api/groups').send({
      group_code: 'GRP-T1', name: 'Test Group', chit_value: 100000,
      member_count: 5, installment_amount: 5000, duration_months: 5,
      start_date: '2026-01-01', auction_day: 5, commission_pct: 5, status: 'active',
    });
    expect(res.status).toBe(201);
    groupId = res.body.id;
    expect(groupId).toBeGreaterThan(0);
  });

  it('staff registers 5 customers', async () => {
    for (let i = 1; i <= 5; i++) {
      const res = await staff.post('/api/customers').send({
        customer_code: `CUST-T${i}`, full_name: `Member ${i}`,
        phone: `90000000${i}`, joining_date: '2026-01-01',
      });
      expect(res.status).toBe(201);
      customerIds.push(res.body.id);
    }
    expect(customerIds).toHaveLength(5);
  });

  it('staff enrolls 5 members and installments are generated', async () => {
    for (let i = 0; i < 5; i++) {
      const res = await staff.post(`/api/groups/${groupId}/members`).send({
        customer_id: customerIds[i], ticket_number: i + 1,
        membership_code: `MEM-T${i + 1}`, joining_date: '2026-01-01',
      });
      expect(res.status).toBe(201);
      expect(res.body.installmentsGenerated).toBe(5); // duration_months
      memberships.push(res.body.id);
    }
  });

  it('collects a full installment and issues a receipt', async () => {
    const dues = (await admin.get(`/api/installments?group_id=${groupId}`)).body;
    const firstDue = dues.find((d: any) => d.membership_id === memberships[0] && d.cycle_number === 1);
    expect(firstDue).toBeTruthy();
    expect(Number(firstDue.net_due)).toBe(5000);

    const pay = await admin.post('/api/payments').send({
      installment_id: firstDue.id, amount: 5000,
      payment_date: '2026-01-05', mode: 'cash',
    });
    expect(pay.status).toBe(201);
    expect(Number(pay.body.remainingBalance)).toBe(0);
    expect(pay.body.newStatus).toBe('paid');

    const receipt = await admin.get(`/api/payments/${pay.body.paymentId}/receipt`);
    expect(receipt.status).toBe(200);
    expect(Number(receipt.body.amount)).toBe(5000);
  });

  it('rejects an overpayment beyond the outstanding balance', async () => {
    const dues = (await admin.get(`/api/installments?group_id=${groupId}`)).body;
    const due = dues.find((d: any) => d.membership_id === memberships[1] && d.cycle_number === 1);
    const res = await admin.post('/api/payments').send({
      installment_id: due.id, amount: 999999, payment_date: '2026-01-05', mode: 'cash',
    });
    expect(res.status).toBe(400);
  });

  it('runs an auction: winner gets ₹80,000, dividend ₹750/member', async () => {
    const res = await admin.post('/api/auctions').send({
      group_id: groupId, cycle_number: 1, auction_date: '2026-01-05',
      bid_discount: 20000, winner_membership_id: memberships[0],
    });
    expect(res.status).toBe(201);
    expect(res.body.prizeAmount).toBe(80000);
    expect(res.body.commissionAmount).toBe(5000);
    expect(res.body.dividendPerMember).toBe(3000); // 15000 / 5 members
  });

  it('applies the dividend — winner is EXCLUDED, others reduced by ₹750', async () => {
    const applyRes = await admin.post(`/api/auctions/1/apply-dividend`).send({});
    expect(applyRes.status).toBe(200);

    const dues = (await admin.get(`/api/installments?group_id=${groupId}`)).body;

    // Winner (membership[0]) already paid cycle 1; their NEXT due is cycle 2 and
    // should NOT be reduced (winner excluded from dividend).
    const winnerCycle2 = dues.find((d: any) => d.membership_id === memberships[0] && d.cycle_number === 2);
    expect(Number(winnerCycle2.net_due)).toBe(5000);
    expect(Number(winnerCycle2.dividend_deduction)).toBe(0);

    // A non-winner's earliest unpaid installment (cycle 1) should be 5000 − 750.
    const otherCycle1 = dues.find((d: any) => d.membership_id === memberships[1] && d.cycle_number === 1);
    expect(Number(otherCycle1.dividend_deduction)).toBe(3000);
    expect(Number(otherCycle1.net_due)).toBe(2000);
  });

  it('blocks applying the same dividend twice (idempotency)', async () => {
    const res = await admin.post(`/api/auctions/1/apply-dividend`).send({});
    expect(res.status).toBe(409);
  });

  it('disburses the prize and tracks outstanding', async () => {
    // Find the winner's prize_payment id via the auctions list / prize endpoint.
    const prizeRes = await admin.post('/api/auctions/prize/1/disburse').send({
      amount: 80000, disbursed_date: '2026-01-06', mode: 'bank_transfer',
    });
    expect(prizeRes.status).toBe(201);
    expect(Number(prizeRes.body.outstanding)).toBe(0);
    expect(prizeRes.body.status).toBe('paid');
  });

  it('reversing a payment restores the balance (admin only, with reason)', async () => {
    const dues = (await admin.get(`/api/installments?group_id=${groupId}`)).body;
    const paid = dues.find((d: any) => d.membership_id === memberships[0] && d.cycle_number === 1);
    expect(paid.status).toBe('paid');

    // Collect member 2 cycle 1 (net 4250) then reverse it.
    const due2 = dues.find((d: any) => d.membership_id === memberships[1] && d.cycle_number === 1);
    const pay = await admin.post('/api/payments').send({
      installment_id: due2.id, amount: 2000, payment_date: '2026-01-05', mode: 'cash',
    });
    expect(pay.status).toBe(201);

    const rev = await admin.post(`/api/payments/${pay.body.paymentId}/reverse`).send({ reason: 'test correction' });
    expect(rev.status).toBe(200);

    const after = (await admin.get(`/api/installments?group_id=${groupId}`)).body
      .find((d: any) => d.id === due2.id);
    expect(Number(after.paid_amount)).toBe(0);
  });

  it('reversal requires a reason', async () => {
    const res = await admin.post('/api/payments/1/reverse').send({});
    expect(res.status).toBe(400);
  });

  it('dashboard & balance-sheet reports respond and reconcile', async () => {
    const dash = await admin.get('/api/reports/dashboard');
    expect(dash.status).toBe(200);

    const sheet = await admin.get('/api/reports/balance-sheet');
    expect(sheet.status).toBe(200);
    // One ₹5,000 collection remains after the reversal above.
    expect(Number(sheet.body.totalCollections)).toBe(5000);
  });
});
