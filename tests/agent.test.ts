import { describe, it, expect, beforeAll } from 'vitest';
import { resetDb, login, auth } from './helpers.ts';
import { pool } from '../server/db.ts';

/**
 * Field-agent data-scoping: an agent must only see customers assigned to them.
 */
describe('agent customer-data restrictions', () => {
  let admin: ReturnType<typeof auth>;
  let agentToken: string;
  let agentUserId: number;

  beforeAll(async () => {
    await resetDb();
    admin = auth(await login('admin', 'admin123'));
    agentToken = await login('agent', 'agent123');

    const [[agentRow]] = (await pool.query("SELECT id FROM users WHERE username = 'agent'")) as any;
    agentUserId = agentRow.id;
  });

  it('agent sees only customers assigned to them', async () => {
    // One customer assigned to the agent, one not.
    await admin.post('/api/customers').send({
      customer_code: 'CUST-A1', full_name: 'Assigned Cust',
      phone: '9111111111', joining_date: '2026-01-01', assigned_agent_id: agentUserId,
    });
    await admin.post('/api/customers').send({
      customer_code: 'CUST-A2', full_name: 'Unassigned Cust',
      phone: '9222222222', joining_date: '2026-01-01',
    });

    const agent = auth(agentToken);
    const res = await agent.get('/api/customers');
    expect(res.status).toBe(200);
    const names = res.body.map((c: any) => c.full_name);
    expect(names).toContain('Assigned Cust');
    expect(names).not.toContain('Unassigned Cust');
  });
});
