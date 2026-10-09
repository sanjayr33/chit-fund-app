import { useEffect, useState } from 'react';
import { api } from '../../lib/api.ts';
import { Card, Input, Button } from '../../components/ui.tsx';

export default function Settings() {
  const [form, setForm] = useState<any>(null);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const set = (k: string) => (v: string) => setForm((f: any) => ({ ...f, [k]: v }));

  useEffect(() => { api.get('/settings').then(setForm).catch((e) => setError(e.message)); }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(''); setError('');
    try {
      await api.patch('/settings', {
        company_name: form.company_name, address: form.address, phone: form.phone,
        email: form.email, currency: form.currency, receipt_prefix: form.receipt_prefix,
        default_commission_pct: Number(form.default_commission_pct),
      });
      setMsg('Settings saved.');
    } catch (err: any) { setError(err.message); }
  }

  if (!form) return <div className="text-slate-500">Loading…</div>;

  return (
    <div className="space-y-5 max-w-2xl">
      <h2 className="text-lg font-semibold text-slate-800">Company Settings</h2>
      <Card>
        <form onSubmit={submit} className="space-y-3">
          <Input label="Company Name" value={form.company_name ?? ''} onChange={set('company_name')} />
          <Input label="Address" value={form.address ?? ''} onChange={set('address')} />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Phone" value={form.phone ?? ''} onChange={set('phone')} />
            <Input label="Email" value={form.email ?? ''} onChange={set('email')} />
            <Input label="Currency" value={form.currency ?? 'INR'} onChange={set('currency')} />
            <Input label="Receipt Prefix" value={form.receipt_prefix ?? 'RCPT'} onChange={set('receipt_prefix')} />
            <Input label="Default Commission %" type="number" value={String(form.default_commission_pct ?? 5)} onChange={set('default_commission_pct')} />
          </div>
          {error && <div className="text-rose-600 text-sm">{error}</div>}
          {msg && <div className="text-emerald-600 text-sm">{msg}</div>}
          <div className="pt-2"><Button type="submit">Save Settings</Button></div>
        </form>
      </Card>
    </div>
  );
}
