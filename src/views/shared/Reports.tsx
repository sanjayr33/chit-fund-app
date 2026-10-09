import { useEffect, useState } from 'react';
import { api, money } from '../../lib/api.ts';
import { Card, StatCard, Input, Button } from '../../components/ui.tsx';
import { Boxes, ChevronDown } from 'lucide-react';

export default function Reports() {
  const [sheet, setSheet] = useState<any>(null);
  const [collections, setCollections] = useState<any[]>([]);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [error, setError] = useState('');

  async function loadCollections() {
    try {
      const params = new URLSearchParams();
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      const q = params.toString() ? `?${params.toString()}` : '';
      setCollections(await api.get(`/reports/collections${q}`));
    } catch (e: any) { setError(e.message); }
  }

  useEffect(() => {
    api.get('/reports/balance-sheet').then(setSheet).catch((e) => setError(e.message));
    loadCollections();
  }, []);

  // Group the collection rows by their chit group.
  const groups = Array.from(
    collections.reduce((map, c) => {
      const key = c.group_name ?? 'Ungrouped';
      if (!map.has(key)) map.set(key, [] as any[]);
      map.get(key)!.push(c);
      return map;
    }, new Map<string, any[]>()),
  ).map(([name, items]) => ({
    name,
    items,
    total: items.reduce((s, c) => s + Number(c.amount), 0),
  })).sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="space-y-5">
      <h2 className="text-lg font-semibold text-slate-800">Reports & Financial Summary</h2>
      {error && <div className="text-rose-600 text-sm">{error}</div>}

      {sheet && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          <StatCard label="Total Collections" value={money(sheet.totalCollections)} />
          <StatCard label="Total Expenses" value={money(sheet.totalExpenses)} />
          <StatCard label="Prize Disbursed" value={money(sheet.totalPrizeDisbursed)} />
          <StatCard label="Outstanding" value={money(sheet.totalOutstanding)} />
          <StatCard label="Net Position" value={money(sheet.netPosition)} />
        </div>
      )}

      <Card title="Collection Report">
        <div className="flex flex-wrap items-end gap-3 mb-4">
          <div className="w-40"><Input label="From" type="date" value={from} onChange={setFrom} /></div>
          <div className="w-40"><Input label="To" type="date" value={to} onChange={setTo} /></div>
          <Button variant="secondary" onClick={loadCollections}>Apply</Button>
          <Button variant="ghost" onClick={() => window.print()}>Print</Button>
        </div>

        {/* One card per group — click to expand its collection report inline */}
        <div className="space-y-4 printable">
          {groups.map((g) => {
            const open = openGroup === g.name;
            return (
              <div key={g.name} className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                {/* Card header — click to toggle the report */}
                <button
                  onClick={() => setOpenGroup(open ? null : g.name)}
                  className="w-full flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-left hover:bg-slate-50 transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="w-9 h-9 rounded-lg bg-[#1f5fd1] text-white flex items-center justify-center shrink-0">
                      <Boxes size={18} />
                    </span>
                    <div>
                      <div className="font-semibold text-slate-800">{g.name}</div>
                      <div className="text-xs text-slate-400">{g.items.length} payment{g.items.length === 1 ? '' : 's'}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs rounded-md bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200 px-2 py-1">
                      Total Collected: <span className="font-semibold">{money(g.total)}</span>
                    </span>
                    <ChevronDown size={16} className={`text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
                  </div>
                </button>

                {/* Collection report (inside the card) */}
                {open && (
                  <div className="border-t border-slate-200 px-5 py-4">
                    <table className="w-full text-sm">
                      <thead className="text-slate-500 text-left">
                        <tr><th className="py-2">Date</th><th>Receipt</th><th>Customer</th><th>Mode</th><th className="text-right">Amount</th></tr>
                      </thead>
                      <tbody>
                        {g.items.map((c: any, i: number) => (
                          <tr key={i} className="border-t border-slate-100">
                            <td className="py-2">{c.payment_date}</td>
                            <td className="font-mono text-xs">{c.receipt_number}</td>
                            <td>{c.customer_name}</td>
                            <td className="capitalize">{String(c.mode).replace('_', ' ')}</td>
                            <td className="text-right">{money(c.amount)}</td>
                          </tr>
                        ))}
                        {g.items.length === 0 && <tr><td colSpan={5} className="py-6 text-center text-slate-400">No collections for this group</td></tr>}
                      </tbody>
                      <tfoot>
                        <tr className="border-t border-slate-200 font-semibold">
                          <td className="py-2" colSpan={4}>Total</td>
                          <td className="text-right">{money(g.total)}</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
          {groups.length === 0 && (
            <div className="text-center py-10 text-slate-400">No collections in range</div>
          )}
        </div>
      </Card>
    </div>
  );
}
