import { useEffect, useState } from 'react';
import { api, money } from '../../lib/api.ts';
import { Button, Input, Select, Modal, Badge } from '../../components/ui.tsx';
import { Receipt } from '../../components/Receipt.tsx';
import type { Installment } from '../../lib/types.ts';

const MODES = [
  { value: 'cash', label: 'Cash' },
  { value: 'upi', label: 'UPI' },
  { value: 'bank_transfer', label: 'Bank Transfer' },
  { value: 'cheque', label: 'Cheque' },
  { value: 'other', label: 'Other' },
];

/** Field agent's simplified collection sheet — only their assigned customers. */
export default function AgentCollections() {
  const [dues, setDues] = useState<Installment[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [payFor, setPayFor] = useState<Installment | null>(null);
  const [receipt, setReceipt] = useState<any>(null);
  const [error, setError] = useState('');

  async function load() {
    try {
      const q = statusFilter ? `?status=${statusFilter}` : '';
      setDues(await api.get<Installment[]>(`/installments${q}`));
    } catch (e: any) { setError(e.message); }
  }
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [statusFilter]);

  const filtered = dues.filter((d) =>
    !search || d.customer_name?.toLowerCase().includes(search.toLowerCase()));

  // Quick counts for the "Due" vs "Overdue" bill views.
  const dueCount = dues.filter((d) => d.status === 'pending' || d.status === 'partially_paid').length;
  const overdueCount = dues.filter((d) => d.status === 'overdue').length;

  async function showReceipt(id: number) { setReceipt(await api.get(`/payments/${id}/receipt`)); }

  return (
    <div className="space-y-5">
      <h2 className="text-lg font-semibold text-slate-800">Collection Sheet</h2>

      {/* Due / Overdue bill filters */}
      <div className="flex flex-wrap items-end gap-3">
        <div className="max-w-xs">
          <Select label="Bills" value={statusFilter} onChange={setStatusFilter}
            options={[
              { value: '', label: 'All bills' },
              { value: 'pending', label: 'Due (pending)' },
              { value: 'partially_paid', label: 'Partially paid' },
              { value: 'overdue', label: 'Overdue' },
              { value: 'paid', label: 'Paid' },
            ]} />
        </div>
        <div className="flex-1 min-w-[12rem] max-w-md">
          <Input label="Search" value={search} onChange={setSearch} placeholder="Search customer…" />
        </div>
      </div>

      {/* Due vs Overdue tally chips */}
      <div className="flex gap-3 text-sm">
        <button onClick={() => setStatusFilter('pending')}
          className="px-3 py-1.5 rounded border border-slate-200 bg-white hover:border-slate-300">
          Due bills: <span className="font-semibold text-slate-800">{dueCount}</span>
        </button>
        <button onClick={() => setStatusFilter('overdue')}
          className="px-3 py-1.5 rounded border border-slate-200 bg-white hover:border-slate-300">
          Overdue bills: <span className="font-semibold text-rose-600">{overdueCount}</span>
        </button>
        {statusFilter && (
          <button onClick={() => setStatusFilter('')}
            className="px-3 py-1.5 rounded text-[#1f5fd1] hover:underline">Clear filter</button>
        )}
      </div>

      {error && <div className="text-rose-600 text-sm">{error}</div>}

      <div className="space-y-3">
        {filtered.map((d) => (
          <div key={d.id} className="bg-white rounded-md border border-slate-200 p-4 flex items-center justify-between">
            <div>
              <div className="font-medium text-slate-800">{d.customer_name}</div>
              <div className="text-xs text-slate-500">{d.group_name} · Ticket #{d.ticket_number} · Cycle {d.cycle_number} · Due {d.due_date}</div>
              <div className="mt-1"><Badge status={d.status} /></div>
            </div>
            <div className="text-right">
              <div className="font-bold text-slate-800">{money(Number(d.net_due) - Number(d.paid_amount))}</div>
              <div className="text-xs text-slate-400">outstanding</div>
              {d.status !== 'paid' && (
                <Button className="mt-2" onClick={() => setPayFor(d)}>Collect</Button>
              )}
            </div>
          </div>
        ))}
        {filtered.length === 0 && <div className="text-slate-400">No dues for your customers.</div>}
      </div>

      {payFor && (
        <PaymentForm due={payFor} onClose={() => setPayFor(null)}
          onPaid={(id) => { setPayFor(null); load(); showReceipt(id); }} />
      )}
      {receipt && <Receipt data={receipt} onClose={() => setReceipt(null)} />}
    </div>
  );
}

function PaymentForm({ due, onClose, onPaid }:
  { due: Installment; onClose: () => void; onPaid: (id: number) => void }) {
  const outstanding = Number(due.net_due) - Number(due.paid_amount);
  const [form, setForm] = useState({
    amount: String(outstanding), payment_date: new Date().toISOString().slice(0, 10),
    mode: 'cash', remarks: '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: string) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;                   // ignore rapid re-submits (double-click)
    // Client-side overpayment guard (server enforces this too).
    if (Number(form.amount) > outstanding) {
      setError(`Amount cannot exceed the outstanding balance of ${money(outstanding)}.`);
      return;
    }
    setBusy(true); setError('');
    try {
      const res = await api.post<{ paymentId: number }>('/payments', {
        installment_id: due.id, amount: Number(form.amount),
        payment_date: form.payment_date, mode: form.mode, remarks: form.remarks || undefined,
      });
      onPaid(res.paymentId);
    } catch (err: any) { setError(err.message); setBusy(false); }
  }

  return (
    <Modal title={`Collect — ${due.customer_name}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <Input label={`Amount (max ${money(outstanding)})`} type="number" value={form.amount} onChange={set('amount')} required />
        <Input label="Payment Date" type="date" value={form.payment_date} onChange={set('payment_date')} required />
        <Select label="Payment Method" value={form.mode} onChange={set('mode')} options={MODES} />
        <Input label="Notes" value={form.remarks} onChange={set('remarks')} />
        {error && <div className="text-rose-600 text-sm">{error}</div>}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" disabled={busy}>{busy ? 'Recording…' : 'Record Payment'}</Button>
        </div>
      </form>
    </Modal>
  );
}
