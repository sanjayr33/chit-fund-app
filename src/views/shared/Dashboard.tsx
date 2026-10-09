import { useEffect, useState } from 'react';
import { api, money } from '../../lib/api.ts';
import { StatCard, Card, PageHeader } from '../../components/ui.tsx';
import { Banknote, TrendingDown, Boxes, Users } from 'lucide-react';
import type { DashboardSummary } from '../../lib/types.ts';

export default function Dashboard() {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get<DashboardSummary>('/reports/dashboard').then(setData).catch((e) => setError(e.message));
  }, []);

  if (error) return <div className="text-rose-600 text-sm">{error}</div>;
  if (!data) return <DashboardSkeleton />;

  return (
    <div>
      <PageHeader title="Dashboard" subtitle="Operational overview for today" />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Collected Today" value={money(data.collectionToday.total)} hint={`${data.collectionToday.count} payment(s)`} accent="emerald" icon={<Banknote size={15} />} />
        <StatCard label="Outstanding Dues" value={money(data.outstanding.total)} hint="Across all active groups" accent="amber" icon={<TrendingDown size={15} />} />
        <StatCard label="Active Groups" value={data.activeGroups ?? '—'} hint="Currently running" accent="blue" icon={<Boxes size={15} />} />
        <StatCard label="Total Customers" value={data.totalCustomers ?? '—'} hint="Registered members" accent="slate" icon={<Users size={15} />} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mt-4">
        <Card title="This Month" className="lg:col-span-1">
          <dl className="text-sm divide-y divide-slate-100">
            <Row label="Expenses" value={money(data.expenseThisMonth ?? 0)} />
            <Row label="Collected today" value={money(data.collectionToday.total)} />
            <Row label="Outstanding" value={money(data.outstanding.total)} />
          </dl>
        </Card>

        <Card title="Getting started" className="lg:col-span-2">
          <ol className="text-sm text-slate-600 space-y-2 list-decimal list-inside leading-relaxed">
            <li>Configure company settings and create user accounts.</li>
            <li>Create a chit group, then register and enroll customers.</li>
            <li>Record collections against installments and issue receipts.</li>
            <li>Run auctions — the system calculates prize, commission and dividend.</li>
            <li>Track prize disbursement and review reports.</li>
          </ol>
          <p className="text-xs text-slate-400 mt-4 pt-3 border-t border-slate-100">
            Payment reversals require an administrator and a documented reason.
          </p>
        </Card>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between py-2">
      <dt className="text-slate-500">{label}</dt>
      <dd className="font-medium text-slate-800 tabular-nums">{value}</dd>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div>
      <div className="mb-5">
        <div className="skeleton h-6 w-40 mb-2" />
        <div className="skeleton h-4 w-56" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="bg-white rounded-md border border-slate-200 p-4">
            <div className="skeleton h-3 w-24 mb-3" />
            <div className="skeleton h-6 w-28 mb-2" />
            <div className="skeleton h-3 w-20" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mt-4">
        <div className="bg-white rounded-md border border-slate-200 p-4 h-40 skeleton" />
        <div className="lg:col-span-2 bg-white rounded-md border border-slate-200 p-4 h-40 skeleton" />
      </div>
    </div>
  );
}
