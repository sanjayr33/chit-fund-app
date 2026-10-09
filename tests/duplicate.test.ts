import { describe, it, expect, beforeAll } from 'vitest';
import { resetDb, login, auth } from './helpers.ts';

/**
 * Duplicate-submission guard: an identical payment (same installment, amount,
 * collector and date) within 60 seconds is rejected with 409.
 */
describe('duplicate payment handling', () => {
  let admin: ReturnType<typeof auth>;
  let installmentId: number;

  beforeAll(async () => {
    await resetDb();
    admin = auth(await login('admin', 'admin123'));

    const g = await admin.post('/api/groups').send({
      group_code: 'GRP-D', name: 'Dup Group', chit_value: 100000,
      member_count: 5, installment_amount: 5000, duration_months: 5,
      start_date: '2026-01-01', commission_pct: 5, status: 'active',
    });
    const c = await admin.post('/api/customers').send({
      customer_code: 'CUST-D1', full_name: 'Dup Cust', phone: '9333333333', joining_date: '2026-01-01',
    });
    const m = await admin.post(`/api/groups/${g.body.id}/members`).send({
      customer_id: c.body.id, ticket_number: 1, membership_code: 'MEM-D1', joining_date: '2026-01-01',
    });
    const dues = (await admin.get(`/api/installments?group_id=${g.body.id}`)).body;
    installmentId = dues.find((d: any) => d.membership_id === m.body.id && d.cycle_number === 1).id;
  });

  it('accepts the first payment but rejects an identical immediate repeat', async () => {
    const body = { installment_id: installmentId, amount: 1000, payment_date: '2026-01-05', mode: 'cash' };

    const first = await admin.post('/api/payments').send(body);
    expect(first.status).toBe(201);

    const dupe = await admin.post('/api/payments').send(body);
    expect(dupe.status).toBe(409);
  });
});
