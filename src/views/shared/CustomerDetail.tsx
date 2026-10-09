import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api, money } from '../../lib/api.ts';
import { Card, Badge, Button, Input, Modal } from '../../components/ui.tsx';
import { useAuth } from '../../context/AuthContext.tsx';

export default function CustomerDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  const [reverseFor, setReverseFor] = useState<any>(null);
  const [showEdit, setShowEdit] = useState(false);

  function load() {
    api.get(`/customers/${id}`).then(setData).catch((e) => setError(e.message));
  }
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [id]);

  if (error) return <div className="text-rose-600 text-sm">{error}</div>;
  if (!data) return <div className="text-slate-500 text-sm">Loading…</div>;

  const { customer, memberships, payments } = data;
  const isAdmin = user?.role === 'admin';
  // Staff and admin can maintain customer records (field agents cannot).
  const canEdit = user?.role === 'admin' || user?.role === 'staff';

  return (
    <div className="space-y-5">
      <Link to="/customers" className="text-sm text-[#1f5fd1] hover:underline">← Back to customers</Link>
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-slate-800">{customer.full_name}</h2>
        {canEdit && <Button variant="secondary" onClick={() => setShowEdit(true)}>Edit Customer</Button>}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card title="Contact" className="lg:col-span-1">
          <dl className="text-sm space-y-2">
            <Row label="Code" value={customer.customer_code} />
            <Row label="Phone" value={customer.phone} />
            <Row label="Email" value={customer.email ?? '—'} />
            <Row label="Address" value={customer.address ?? '—'} />
            <Row label="Nominee" value={customer.nominee_name ?? '—'} />
            <Row label="Joined" value={customer.joining_date} />
          </dl>
        </Card>

        <Card title="Memberships" className="lg:col-span-2">
          <table className="w-full text-sm">
            <thead className="text-slate-500 text-left">
              <tr><th className="py-2">Group</th><th>Ticket</th><th>Paid</th><th>Pending</th><th>Status</th></tr>
            </thead>
            <tbody>
              {memberships.map((m: any) => (
                <tr key={m.id} className="border-t border-slate-100">
                  <td className="py-2">{m.group_name}</td>
                  <td>#{m.ticket_number}</td>
                  <td>{money(m.paid_amount)}</td>
                  <td>{m.pending_count}</td>
                  <td><Badge status={m.status} /></td>
                </tr>
              ))}
              {memberships.length === 0 && <tr><td colSpan={5} className="py-4 text-slate-400">No memberships</td></tr>}
            </tbody>
          </table>
        </Card>
      </div>

      <Card title="Recent Payments">
        <table className="w-full text-sm">
          <thead className="text-slate-500 text-left">
            <tr>
              <th className="py-2">Receipt</th><th>Date</th><th>Amount</th>
              <th>Mode</th><th>Balance</th>{isAdmin && <th></th>}
            </tr>
          </thead>
          <tbody>
            {payments.map((p: any) => (
              <tr key={p.id} className="border-t border-slate-100">
                <td className="py-2 font-mono text-xs">{p.receipt_number}</td>
                <td>{p.payment_date}</td>
                <td>{money(p.amount)}</td>
                <td className="capitalize">{p.mode.replace('_', ' ')}</td>
                <td>{money(p.remaining_balance)}</td>
                {isAdmin && (
                  <td className="text-right">
                    <Button variant="ghost" onClick={() => setReverseFor(p)}>Reverse</Button>
                  </td>
                )}
              </tr>
            ))}
            {payments.length === 0 && (
              <tr><td colSpan={isAdmin ? 6 : 5} className="py-4 text-slate-400">No payments yet</td></tr>
            )}
          </tbody>
        </table>
        {isAdmin && payments.length > 0 && (
          <p className="text-xs text-slate-400 mt-3 pt-3 border-t border-slate-100">
            Payments are never edited or deleted. To correct a mistake, reverse the payment with a
            reason — the original record and the reversal are both retained in full.
          </p>
        )}
      </Card>

      {reverseFor && (
        <ReverseForm
          payment={reverseFor}
          onClose={() => setReverseFor(null)}
          onDone={() => { setReverseFor(null); load(); }}
        />
      )}

      {showEdit && (
        <CustomerEditForm
          customer={customer}
          onClose={() => setShowEdit(false)}
          onSaved={() => { setShowEdit(false); load(); }}
        />
      )}
    </div>
  );
}

/**
 * Update an existing customer. The customer_code is immutable (identity), so it
 * is shown read-only. Persisted via PATCH /api/customers/:id (staff/admin only,
 * enforced server-side).
 */
function CustomerEditForm({ customer, onClose, onSaved }:
  { customer: any; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    full_name: customer.full_name ?? '',
    phone: customer.phone ?? '',
    email: customer.email ?? '',
    address: customer.address ?? '',
    id_proof_type: customer.id_proof_type ?? '',
    id_proof_number: customer.id_proof_number ?? '',
    nominee_name: customer.nominee_name ?? '',
    nominee_phone: customer.nominee_phone ?? '',
  });
  const [error, setError] = useState('');
  const set = (k: string) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.patch(`/customers/${customer.id}`, form);
      onSaved();
    } catch (err: any) { setError(err.message); }
  }

  return (
    <Modal title={`Edit Customer — ${customer.customer_code}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Input label="Customer Code (read-only)" value={customer.customer_code} onChange={() => {}} disabled />
          <Input label="Full Name" value={form.full_name} onChange={set('full_name')} required />
          <Input label="Phone" value={form.phone} onChange={set('phone')} required />
          <Input label="Email" value={form.email} onChange={set('email')} />
          <Input label="ID Proof Type" value={form.id_proof_type} onChange={set('id_proof_type')} />
          <Input label="ID Proof Number" value={form.id_proof_number} onChange={set('id_proof_number')} />
          <Input label="Nominee Name" value={form.nominee_name} onChange={set('nominee_name')} />
          <Input label="Nominee Phone" value={form.nominee_phone} onChange={set('nominee_phone')} />
        </div>
        <Input label="Address" value={form.address} onChange={set('address')} />
        {error && <div className="text-rose-600 text-sm">{error}</div>}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit">Save Changes</Button>
        </div>
      </form>
    </Modal>
  );
}

function ReverseForm({ payment, onClose, onDone }:
  { payment: any; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!reason.trim()) { setError('A reason is required to reverse a payment.'); return; }
    setBusy(true); setError('');
    try {
      await api.post(`/payments/${payment.id}/reverse`, { reason: reason.trim() });
      onDone();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title="Reverse Payment" onClose={onClose}>
      <div className="text-sm text-slate-600 mb-3 bg-amber-50 border border-amber-200 rounded px-3 py-2">
        You are reversing receipt <span className="font-mono">{payment.receipt_number}</span> for{' '}
        <strong>{money(payment.amount)}</strong>. This restores the installment balance. The original
        payment is kept and the reversal is recorded with your reason.
      </div>
      <form onSubmit={submit} className="space-y-3">
        <Input label="Reason (required)" value={reason} onChange={setReason}
               placeholder="e.g. Amount entered as 50,000 instead of 5,000" required />
        {error && <div className="text-rose-600 text-sm">{error}</div>}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="danger" disabled={busy}>
            {busy ? 'Reversing…' : 'Reverse Payment'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-slate-500">{label}</dt>
      <dd className="text-slate-700 font-medium text-right">{value}</dd>
    </div>
  );
}
