import { useEffect, useState } from 'react';
import { api } from '../../lib/api.ts';
import { Input, Button, Card } from '../../components/ui.tsx';

export default function AuditLog() {
  const [logs, setLogs] = useState<any[]>([]);
  const [module, setModule] = useState('');
  const [error, setError] = useState('');

  async function load() {
    try {
      const q = module ? `?module=${encodeURIComponent(module)}` : '';
      setLogs(await api.get(`/audit${q}`));
    } catch (e: any) { setError(e.message); }
  }
  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  return (
    <div className="space-y-5">
      <h2 className="text-lg font-semibold text-slate-800">Audit Log</h2>
      <div className="flex gap-2 max-w-md">
        <Input value={module} onChange={setModule} placeholder="Filter by module (payment, auction…)" />
        <Button variant="secondary" onClick={load}>Filter</Button>
      </div>
      {error && <div className="text-rose-600 text-sm">{error}</div>}

      <Card>
        <table className="w-full text-sm">
          <thead className="text-slate-500 text-left">
            <tr><th className="py-2">Time</th><th>Actor</th><th>Action</th><th>Module</th><th>Record</th><th>Reason</th></tr>
          </thead>
          <tbody>
            {logs.map((l) => (
              <tr key={l.id} className="border-t border-slate-100">
                <td className="py-2 whitespace-nowrap text-xs">{l.created_at}</td>
                <td>{l.actor_name ?? '—'}</td>
                <td><span className="font-medium">{l.action}</span></td>
                <td>{l.module}</td>
                <td className="font-mono text-xs">{l.record_id ?? '—'}</td>
                <td className="text-slate-500">{l.reason ?? '—'}</td>
              </tr>
            ))}
            {logs.length === 0 && <tr><td colSpan={6} className="py-6 text-center text-slate-400">No audit entries</td></tr>}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
