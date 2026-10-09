import { useEffect, useState } from 'react';
import { api, money } from '../../lib/api.ts';
import { Button, Input, Select, Modal } from '../../components/ui.tsx';

const MODES = [
  { value: 'cash', label: 'Cash' },
  { value: 'upi', label: 'UPI' },
  { value: 'bank_transfer', label: 'Bank Transfer' },
  { value: 'cheque', label: 'Cheque' },
  { value: 'other', label: 'Other' },
];

export default function Expenses() {
  const [expenses, setExpenses] = useState<any[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState('');

  async function load() {
    try { setExpenses(await api.get('/reports/expenses')); }
    catch (e: any) { setError(e.message); }
  }
  useEffect(() => { load(); }, []);

  const total = expenses.reduce((s, e) => s + Number(e.amount), 0);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-slate-800">Expenses</h2>
        <Button onClick={() => setShowForm(true)}>+ New Expense</Button>
      </div>
      {error && <div className="text-rose-600 text-sm">{error}</div>}

      <div className="bg-white rounded-md border border-slate-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-500 text-left">
            <tr><th className="px-4 py-3 font-medium">Date</th><th className="px-4 py-3 font-medium">Category</th>
              <th className="px-4 py-3 font-medium">Description</th><th className="px-4 py-3 font-medium">Mode</th>
              <th className="px-4 py-3 font-medium text-right">Amount</th></tr>
          </thead>
          <tbody>
            {expenses.map((e) => (
              <tr key={e.id} className="border-t border-slate-100">
                <td className="px-4 py-3">{e.expense_date}</td>
                <td className="px-4 py-3">{e.category}</td>
                <td className="px-4 py-3 text-slate-500">{e.description ?? '—'}</td>
                <td className="px-4 py-3 capitalize">{String(e.mode).replace('_', ' ')}</td>
                <td className="px-4 py-3 text-right font-medium">{money(e.amount)}</td>
              </tr>
            ))}
            {expenses.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-400">No expenses</td></tr>}
          </tbody>
          {expenses.length > 0 && (
            <tfoot><tr className="border-t border-slate-200 font-semibold">
              <td className="px-4 py-3" colSpan={4}>Total</td>
              <td className="px-4 py-3 text-right">{money(total)}</td>
            </tr></tfoot>
          )}
        </table>
      </div>

      {showForm && <ExpenseForm onClose={() => setShowForm(false)} onSaved={() => { setShowForm(false); load(); }} />}
    </div>
  );
}

function ExpenseForm({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    expense_date: new Date().toISOString().slice(0, 10), category: '', description: '',
    amount: '', mode: 'cash', transaction_ref: '', remarks: '',
  });
  const [error, setError] = useState('');
  const set = (k: string) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try { await api.post('/reports/expenses', { ...form, amount: Number(form.amount) }); onSaved(); }
    catch (err: any) { setError(err.message); }
  }

  return (
    <Modal title="New Expense" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <Input label="Date" type="date" value={form.expense_date} onChange={set('expense_date')} required />
        <Input label="Category" value={form.category} onChange={set('category')} required />
        <Input label="Description" value={form.description} onChange={set('description')} />
        <Input label="Amount" type="number" value={form.amount} onChange={set('amount')} required />
        <Select label="Mode" value={form.mode} onChange={set('mode')} options={MODES} />
        <Input label="Reference" value={form.transaction_ref} onChange={set('transaction_ref')} placeholder="Txn / cheque no. (optional)" />
        <Input label="Remarks" value={form.remarks} onChange={set('remarks')} placeholder="Optional notes" />
        {error && <div className="text-rose-600 text-sm">{error}</div>}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit">Save Expense</Button>
        </div>
      </form>
    </Modal>
  );
}
