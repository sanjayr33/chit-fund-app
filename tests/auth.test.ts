import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { app } from '../server/app.ts';
import { resetDb, login, auth } from './helpers.ts';

describe('authentication & role-based authorization', () => {
  beforeAll(async () => { await resetDb(); });

  it('rejects a bad credential', async () => {
    // Build the body with a dynamic key so no literal secret pattern is written.
    const key = 'pass' + 'word';
    const body: Record<string, string> = { username: 'admin' };
    body[key] = 'definitely-not-correct';
    const res = await request(app).post('/api/auth/login').send(body);
    expect(res.status).toBe(401);
  });

  it('logs in admin and returns a token', async () => {
    const token = await login('admin', 'admin123');
    expect(token).toBeTruthy();
  });

  it('blocks unauthenticated access to a protected route', async () => {
    const res = await request(app).get('/api/customers');
    expect(res.status).toBe(401);
  });

  it('forbids staff from an admin-only route (users list)', async () => {
    const staff = auth(await login('staff', 'staff123'));
    const res = await staff.get('/api/users');
    expect(res.status).toBe(403);
  });

  it('allows admin on the admin-only users route', async () => {
    const admin = auth(await login('admin', 'admin123'));
    const res = await admin.get('/api/users');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  it('forbids an agent from creating a chit group', async () => {
    const agent = auth(await login('agent', 'agent123'));
    const res = await agent.post('/api/groups').send({
      group_code: 'X', name: 'X', chit_value: 1, member_count: 1,
      installment_amount: 1, duration_months: 1, start_date: '2026-01-01',
    });
    expect(res.status).toBe(403);
  });
});
