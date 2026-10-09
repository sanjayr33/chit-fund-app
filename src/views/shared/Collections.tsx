import { useEffect, useState } from 'react';
import { api, money } from '../../lib/api.ts';
import { Button, Input, Select, Modal, Badge } from '../../components/ui.tsx';
import { Boxes, ArrowLeft, ChevronRight } from 'lucide-react';
import { Receipt } from '../../components/Receipt.tsx';
import type { Installment, ChitGroup } from '../../lib/types.ts';

const MODES = [
  { value: 'cash', label: 'Cash' },
  { value: 'upi', label: 'UPI' },
  { value: 'bank_transfer', label: 'Bank Transfer' },
  { value: 'cheque', label: 'Cheque' },
  { value: 'other', label: 'Other' },
];

export default function Collections() {
  const [dues, setDues] = useState<Installment[]>([]);
  const [allGroups, setAllGroups] = useState<ChitGroup[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [payFor, setPayFor] = useState<Installment | null>(null);
  const [receipt, setReceipt] = useState<any>(null);
  const [error, setError] = useState('');

  async function load() {
    try {
      const q = statusFilter ? `?status=${statusFilter}` : '';
      const [d, g] = await Promise.all([
        api.get<Installment[]>(`/installments${q}`),
        api.get<ChitGroup[]>('/groups'),
      ]);
      setDues(d);
      setAllGroups(g);
    } catch (e: any) { setError(e.message); }
  }
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [statusFilter]);

  async function showReceipt(paymentId: number) {
    const data = await api.get(`/payments/${paymentId}/receipt`);
    setReceipt(data);
  }

  // Per-group aggregates derived from the dues list.
  const aggFor = (groupId: number) => {
    const items = dues.filter((d) => d.group_id === groupId);
    const outstanding = items.reduce((s, d) => s + (Number(d.net_due) - Number(d.paid_amount)), 0);
    const collected = items.reduce((s, d) => s + Number(d.paid_amount), 0);
    const pending = items.filter((d) => d.status !== 'paid').length;
    return { items, outstanding, collected, pending, count: items.length };
  };

  const selectedGroup = allGroups.find((g) => `${g.id}` === selectedGroupId) ?? null;

  return (
    <div className="space-y-5">
      {error && <div className="text-rose-600 text-sm">{error}</div>}

      {/* Card grid (default view) */}
      {!selectedGroup && (
        <>
          <h2 className="text-lg font-semibold text-slate-800">Collections</h2>
          <p className="text-sm text-slate-500 -mt-3">Select a chit group to view and record its collections.</p>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {allGroups.map((g) => {
              const a = aggFor(g.id);
              return (
                <div key={g.id} onClick={() => setSelectedGroupId(`${g.id}`)}
                     className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 cursor-pointer hover:border-[#1f5fd1] hover:shadow transition-all group">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-2.5">
                      <span className="w-9 h-9 rounded-lg bg-[#1f5fd1] text-white flex items-center justify-center shrink-0">
                        <Boxes size={18} />
                      </span>
                      <div>
                        <div className="font-semibold text-slate-800">{g.name}</div>
                        <div className="text-xs font-mono text-slate-400">{g.group_code}</div>
                      </div>
                    </div>
                    <Badge status={g.status} />
                  </div>
                  <dl className="text-sm space-y-1">
                    <div className="flex justify-between"><dt className="text-slate-500">Dues</dt><dd className="font-medium">{a.count} ({a.pending} pending)</dd></div>
                    <div className="flex justify-between"><dt className="text-slate-500">Collected</dt><dd className="font-medium text-emerald-600">{money(a.collected)}</dd></div>
                    <div className="flex justify-between"><dt className="text-slate-500">Outstanding</dt><dd className="font-medium text-amber-600">{money(a.outstanding)}</dd></div>
                  </dl>
                  <div className="flex items-center justify-end gap-1 mt-3 text-xs font-medium text-[#1f5fd1]">
                    View collections <ChevronRight size={14} className="group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </div>
              );
            })}
            {allGroups.length === 0 && (
              <div className="col-span-full text-center py-12 text-slate-400">No chit groups yet. Create one to start collecting.</div>
            )}
          </div>
        </>
      )}

      {/* Group detail (shown after clicking a card) */}
      {selectedGroup && (() => {
        const a = aggFor(selectedGroup.id);
        return (
          <>
            <button onClick={() => setSelectedGroupId(null)}
                    className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800 transition-colors">
              <ArrowLeft size={16} /> All groups
            </button>

            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              {/* Group header with per-group collection summary */}
              <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 bg-gradient-to-r from-blue-50/70 to-white">
                <div className="flex items-center gap-2.5">
                  <span className="w-10 h-10 rounded-lg bg-[#1f5fd1] text-white flex items-center justify-center shrink-0">
                    <Boxes size={20} />
                  </span>
                  <div>
                    <div className="font-semibold text-slate-800">{selectedGroup.name}</div>
                    <div className="text-xs font-mono text-slate-400">{selectedGroup.group_code}</div>
                  </div>
                </div>
                <div className="flex items-center gap-4 text-xs">
                  <span className="text-slate-500">{a.count} due{a.count === 1 ? '' : 's'}</span>
                  <span className="rounded-md bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200 px-2 py-1">Collected: <span className="font-semibold">{money(a.collected)}</span></span>
                  <span className="rounded-md bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200 px-2 py-1">Outstanding: <span className="font-semibold">{money(a.outstanding)}</span></span>
                </div>
              </div>

              {/* Status filter within the group */}
              <div className="px-5 py-3 border-b border-slate-100 max-w-xs">
                <Select label="Filter by status" value={statusFilter} onChange={setStatusFilter}
                  options={[{value:'',label:'All'},{value:'pending',label:'Pending'},
                    {value:'partially_paid',label:'Partially Paid'},{value:'overdue',label:'Overdue'},
                    {value:'paid',label:'Paid'}]} />
              </div>

              <table className="w-full text-sm">
                <thead className="bg-white text-slate-500 text-left">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Customer</th>
                    <th className="px-4 py-2.5 font-medium">Ticket</th>
                    <th className="px-4 py-2.5 font-medium">Cycle</th>
                    <th className="px-4 py-2.5 font-medium">Due Date</th>
                    <th className="px-4 py-2.5 font-medium">Net Due</th>
                    <th className="px-4 py-2.5 font-medium">Paid</th>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                    <th className="px-4 py-2.5 font-medium"></th>
                  </tr>
                </thead>
                <tbody>
                  {a.items.map((d) => (
                    <tr key={d.id} className="border-t border-slate-100 hover:bg-slate-50 transition-colors">
                      <td className="px-4 py-3">{d.customer_name}</td>
                      <td className="px-4 py-3">#{d.ticket_number}</td>
                      <td className="px-4 py-3">{d.cycle_number}</td>
                      <td className="px-4 py-3">{d.due_date}</td>
                      <td className="px-4 py-3">{money(d.net_due)}</td>
                      <td className="px-4 py-3">{money(d.paid_amount)}</td>
                      <td className="px-4 py-3"><Badge status={d.status} /></td>
                      <td className="px-4 py-3">
                        {d.status !== 'paid' && (
                          <Button variant="secondary" onClick={() => setPayFor(d)}>Collect</Button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {a.items.length === 0 && (
                    <tr><td colSpan={8} className="px-4 py-8 text-center text-slate-400">No dues found for this group</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        );
      })()}

      {payFor && (
        <PaymentForm due={payFor}
          onClose={() => setPayFor(null)}
          onPaid={(paymentId) => { setPayFor(null); load(); showReceipt(paymentId); }} />
      )}
      {receipt && <Receipt data={receipt} onClose={() => setReceipt(null)} />}
    </div>
  );
}

function PaymentForm({ due, onClose, onPaid }:
  { due: Installment; onClose: () => void; onPaid: (paymentId: number) => void }) {
  const outstanding = Number(due.net_due) - Number(due.paid_amount);
  const [form, setForm] = useState({
    amount: String(outstanding), payment_date: new Date().toISOString().slice(0, 10),
    mode: 'cash', transaction_ref: '', remarks: '',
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
        installment_id: due.id,
        amount: Number(form.amount),
        payment_date: form.payment_date,
        mode: form.mode,
        transaction_ref: form.transaction_ref || undefined,
        remarks: form.remarks || undefined,
      });
      onPaid(res.paymentId);
    } catch (err: any) { setError(err.message); setBusy(false); }
  }

  return (
    <Modal title={`Collect — ${due.customer_name}`} onClose={onClose}>
      <div className="text-sm text-slate-500 mb-3">
        {due.group_name} · Ticket #{due.ticket_number} · Cycle {due.cycle_number} · Outstanding {money(outstanding)}
      </div>
      <form onSubmit={submit} className="space-y-3">
        <Input label={`Amount (max ${money(outstanding)})`} type="number" value={form.amount} onChange={set('amount')} required />
        <Input label="Payment Date" type="date" value={form.payment_date} onChange={set('payment_date')} required />
        <Select label="Mode" value={form.mode} onChange={set('mode')} options={MODES} />
        <Input label="Transaction Reference" value={form.transaction_ref} onChange={set('transaction_ref')} />
        <Input label="Remarks" value={form.remarks} onChange={set('remarks')} />
        {error && <div className="text-rose-600 text-sm">{error}</div>}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" disabled={busy}>{busy ? 'Recording…' : 'Record Payment'}</Button>
        </div>
      </form>
    </Modal>
  );
}
