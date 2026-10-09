import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../lib/api.ts';
import { Button, Input, Modal, Badge } from '../../components/ui.tsx';
import type { Customer } from '../../lib/types.ts';

export default function Customers() {
  const navigate = useNavigate();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState('');

  async function load() {
    try {
      const q = search ? `?search=${encodeURIComponent(search)}` : '';
      setCustomers(await api.get<Customer[]>(`/customers${q}`));
    } catch (e: any) { setError(e.message); }
  }

  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-slate-800">Customers</h2>
        <Button onClick={() => setShowForm(true)}>+ New Customer</Button>
      </div>

      <div className="flex gap-2 max-w-md">
        <Input value={search} onChange={setSearch} placeholder="Search name, code or phone…" />
        <Button variant="secondary" onClick={load}>Search</Button>
      </div>

      {error && <div className="text-rose-600 text-sm">{error}</div>}

      <div className="bg-white rounded-md border border-slate-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-500 text-left">
            <tr>
              <th className="px-4 py-3 font-medium">Code</th>
              <th className="px-4 py-3 font-medium">Name</th>
              <th className="px-4 py-3 font-medium">Phone</th>
              <th className="px-4 py-3 font-medium">Joined</th>
              <th className="px-4 py-3 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {customers.map((c) => (
              <tr key={c.id} className="border-t border-slate-100 hover:bg-slate-50 cursor-pointer transition-colors"
                  onClick={() => navigate(`/customers/${c.id}`)}>
                <td className="px-4 py-3 font-mono text-xs">{c.customer_code}</td>
                <td className="px-4 py-3 font-medium text-slate-700">{c.full_name}</td>
                <td className="px-4 py-3">{c.phone}</td>
                <td className="px-4 py-3">{c.joining_date}</td>
                <td className="px-4 py-3"><Badge status={c.is_active ? 'active' : 'cancelled'} /></td>
              </tr>
            ))}
            {customers.length === 0 && (
              <tr><td colSpan={5} className="px-4 py-12 text-center text-slate-400">No customers found. Click “+ New Customer” to add one.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {showForm && <CustomerForm onClose={() => setShowForm(false)} onSaved={() => { setShowForm(false); load(); }} />}
    </div>
  );
}

function CustomerForm({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    customer_code: '', full_name: '', phone: '', email: '', address: '',
    id_proof_type: '', id_proof_number: '', nominee_name: '', nominee_phone: '',
    joining_date: new Date().toISOString().slice(0, 10),
  });
  const [error, setError] = useState('');
  const set = (k: string) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try { await api.post('/customers', form); onSaved(); }
    catch (err: any) { setError(err.message); }
  }

  return (
    <Modal title="New Customer" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Input label="Customer Code" value={form.customer_code} onChange={set('customer_code')} required />
          <Input label="Full Name" value={form.full_name} onChange={set('full_name')} required />
          <Input label="Phone" value={form.phone} onChange={set('phone')} required />
          <Input label="Email" value={form.email} onChange={set('email')} />
          <Input label="ID Proof Type" value={form.id_proof_type} onChange={set('id_proof_type')} />
          <Input label="ID Proof Number" value={form.id_proof_number} onChange={set('id_proof_number')} />
          <Input label="Nominee Name" value={form.nominee_name} onChange={set('nominee_name')} />
          <Input label="Nominee Phone" value={form.nominee_phone} onChange={set('nominee_phone')} />
          <Input label="Joining Date" type="date" value={form.joining_date} onChange={set('joining_date')} required />
        </div>
        <Input label="Address" value={form.address} onChange={set('address')} />
        {error && <div className="text-rose-600 text-sm">{error}</div>}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit">Save Customer</Button>
        </div>
      </form>
    </Modal>
  );
}
