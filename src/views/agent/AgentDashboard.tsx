import { useEffect, useState } from 'react';
import { api, money } from '../../lib/api.ts';
import { StatCard, Card, PageHeader } from '../../components/ui.tsx';
import { Banknote, TrendingDown, Wallet } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';

export default function AgentDashboard() {
  const { user } = useAuth();
  const [dash, setDash] = useState<any>(null);
  const [summary, setSummary] = useState<any>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.get('/reports/dashboard'), api.get('/reports/agent-summary')])
      .then(([d, s]) => { setDash(d); setSummary(s); })
      .catch((e) => setError(e.message));
  }, []);

  if (error) return <div className="text-rose-600 text-sm">{error}</div>;
  if (!dash || !summary) return <div className="text-slate-500 text-sm">Loading…</div>;

  const maxTrend = Math.max(1, ...summary.trend.map((t: any) => Number(t.total)));

  return (
    <div>
      <PageHeader title={`Welcome, ${user?.name}`} subtitle="Your field collection workspace" />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard label="Collected Today" value={money(dash.collectionToday.total)} hint={`${dash.collectionToday.count} payment(s)`} accent="emerald" icon={<Banknote size={15} />} />
        <StatCard label="Outstanding (my customers)" value={money(dash.outstanding.total)} hint="Still to collect" accent="amber" icon={<TrendingDown size={15} />} />
        <StatCard label="Collected (all time)" value={money(summary.summary.total_collected)} hint={`${summary.summary.payment_count} payments`} accent="blue" icon={<Wallet size={15} />} />
      </div>

      {/* Commission summary */}
      <Card title="Commission summary" className="mt-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded border border-slate-200 p-3">
            <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Commission rate</div>
            <div className="text-xl font-semibold text-slate-800 mt-1">{Number(summary.commission?.commission_pct ?? 0)}%</div>
          </div>
          <div className="rounded border border-slate-200 p-3">
            <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Base collected</div>
            <div className="text-xl font-semibold text-slate-800 mt-1 tabular-nums">{money(summary.commission?.base_collected ?? 0)}</div>
          </div>
          <div className="rounded border border-slate-200 p-3">
            <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Commission earned</div>
            <div className="text-xl font-semibold text-emerald-700 mt-1 tabular-nums">{money(summary.commission?.commission_earned ?? 0)}</div>
          </div>
        </div>
        <p className="text-xs text-slate-400 mt-3">
          Commission is your configured rate applied to the total you have collected (reversed
          payments are excluded). Contact an administrator to change your rate.
        </p>
      </Card>

      <Card title="Collection trend — last 14 days" className="mt-4">
        {summary.trend.length === 0 ? (
          <div className="text-slate-400 text-sm py-8 text-center">No collections in the last 14 days.</div>
        ) : (
          <div className="flex items-end gap-2 h-44 pt-4">
            {summary.trend.map((t: any, i: number) => (
              <div key={i} className="flex-1 flex flex-col items-center justify-end gap-1">
                <div className="w-full bg-[#1f5fd1] hover:bg-[#1a4fb0] rounded-t transition-colors"
                     style={{ height: `${(Number(t.total) / maxTrend) * 100}%` }}
                     title={money(t.total)} />
                <div className="text-[10px] text-slate-400 whitespace-nowrap">{String(t.date).slice(5)}</div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
