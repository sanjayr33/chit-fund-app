import { useEffect, useState } from 'react';
import { api } from '../../lib/api.ts';
import { Input, Card } from '../../components/ui.tsx';
import type { Customer } from '../../lib/types.ts';

/** Field agent's read-only view of their assigned customers. */
export default function AgentCustomers() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState('');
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
      <h2 className="text-lg font-semibold text-slate-800">My Customers</h2>
      <div className="flex gap-2 max-w-md">
        <Input value={search} onChange={setSearch} placeholder="Search…" />
      </div>
      {error && <div className="text-rose-600 text-sm">{error}</div>}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {customers.map((c) => (
          <Card key={c.id}>
            <div className="font-medium text-slate-800">{c.full_name}</div>
            <div className="text-xs font-mono text-slate-400 mb-2">{c.customer_code}</div>
            <div className="text-sm text-slate-600">{c.phone}</div>
            {c.address && <div className="text-sm text-slate-500">{c.address}</div>}
          </Card>
        ))}
        {customers.length === 0 && <div className="text-slate-400">No customers assigned to you.</div>}
      </div>
    </div>
  );
}
