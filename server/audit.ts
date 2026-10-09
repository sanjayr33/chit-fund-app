import { pool } from './db.ts';

/**
 * Record an auditable action with actor, module, record id, before/after
 * snapshots, and an optional reason (resolves NFR auditability). Payment
 * reversals and material edits must always call this.
 */
export async function recordAudit(opts: {
  actorId: number | null;
  action: 'CREATE' | 'UPDATE' | 'DELETE' | 'REVERSE' | 'LOGIN';
  module: string;
  recordId?: string | number | null;
  before?: unknown;
  after?: unknown;
  reason?: string | null;
}): Promise<void> {
  await pool.query(
    `INSERT INTO audit_log (actor_id, action, module, record_id, before_json, after_json, reason)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      opts.actorId,
      opts.action,
      opts.module,
      opts.recordId != null ? String(opts.recordId) : null,
      opts.before != null ? JSON.stringify(opts.before) : null,
      opts.after != null ? JSON.stringify(opts.after) : null,
      opts.reason ?? null,
    ],
  );
}
