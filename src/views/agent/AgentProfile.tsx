import { useEffect, useState } from 'react';
import { api, money } from '../../lib/api.ts';
import { Card, StatCard, PageHeader } from '../../components/ui.tsx';
import { useAuth } from '../../context/AuthContext.tsx';

/** Agent profile (§3.3): identity + personal collection/commission summary. */
export default function AgentProfile() {
  const { user } = useAuth();
  const [summary, setSummary] = useState<any>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/reports/agent-summary').then(setSummary).catch((e) => setError(e.message));
  }, []);

  const initials = (user?.name ?? '')
    .split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();

  return (
    <div>
      <PageHeader title="My Profile" subtitle="Your account and collection summary" />

      {error && <div className="text-rose-600 text-sm mb-4">{error}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-1">
          <div className="flex items-center gap-3">
            <div className="w-14 h-14 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center text-lg font-semibold">
              {initials}
            </div>
            <div>
              <div className="font-semibold text-slate-800">{user?.name}</div>
              <div className="text-sm text-slate-500 capitalize">Field Agent</div>
            </div>
          </div>
          <dl className="text-sm mt-4 divide-y divide-slate-100">
            <Row label="Username" value={user?.username ?? '—'} />
            <Row label="Email" value={user?.email ?? '—'} />
            <Row label="Role" value="Field Agent" />
          </dl>
        </Card>

        <div className="lg:col-span-2 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <StatCard
              label="Total Collected"
              value={summary ? money(summary.summary.total_collected) : '—'}
              hint="All-time (your collections)"
            />
            <StatCard
              label="Payments Recorded"
              value={summary ? summary.summary.payment_count : '—'}
              hint="Receipts you have issued"
            />
            <StatCard
              label="Commission Earned"
              value={summary ? money(summary.commission?.commission_earned ?? 0) : '—'}
              hint={summary ? `${Number(summary.commission?.commission_pct ?? 0)}% of collections` : undefined}
            />
            <StatCard
              label="Commission Rate"
              value={summary ? `${Number(summary.commission?.commission_pct ?? 0)}%` : '—'}
              hint="Set by administrator"
            />
          </div>
          <Card title="About your workspace">
            <p className="text-sm text-slate-600 leading-relaxed">
              As a field agent you can review your assigned collection sheet, record customer
              payments (amount, method, notes), issue and download receipts, and track your
              collection and commission summary. You only see customers assigned to you.
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between py-2">
      <dt className="text-slate-500">{label}</dt>
      <dd className="font-medium text-slate-800">{value}</dd>
    </div>
  );
}
