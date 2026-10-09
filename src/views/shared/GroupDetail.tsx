import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api, money } from '../../lib/api.ts';
import { Card, Badge, Button, Input, Select, Modal } from '../../components/ui.tsx';
import { useAuth } from '../../context/AuthContext.tsx';

export default function GroupDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [data, setData] = useState<any>(null);
  const [showEnroll, setShowEnroll] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [error, setError] = useState('');

  async function load() {
    try { setData(await api.get(`/groups/${id}`)); }
    catch (e: any) { setError(e.message); }
  }
  useEffect(() => { load(); }, [id]);

  async function changeStatus(status: string) {
    try { await api.patch(`/groups/${id}`, { status }); setConfirmCancel(false); load(); }
    catch (e: any) { setError(e.message); }
  }

  if (error) return <div className="text-rose-600">{error}</div>;
  if (!data) return <div className="text-slate-500">Loading…</div>;
  const { group, members, auctions } = data;
  const editable = group.status !== 'cancelled' && group.status !== 'completed';

  return (
    <div className="space-y-5">
      <Link to="/groups" className="text-sm text-[#1f5fd1] hover:underline">← Back to groups</Link>
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-800">{group.name}</h2>
          <span className="text-xs font-mono text-slate-400">{group.group_code}</span>
        </div>
        <div className="flex items-center gap-3">
          <Badge status={group.status} />
          {user?.role === 'admin' && editable && (
            <div className="flex items-center gap-2">
              <Button variant="secondary" onClick={() => setShowEdit(true)}>Edit</Button>
              {group.status === 'upcoming' && (
                <Button variant="secondary" onClick={() => changeStatus('active')}>Activate</Button>
              )}
              <Button variant="danger" onClick={() => setConfirmCancel(true)}>Cancel Group</Button>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card><div className="text-sm text-slate-500">Chit Value</div><div className="text-lg font-bold">{money(group.chit_value)}</div></Card>
        <Card><div className="text-sm text-slate-500">Installment</div><div className="text-lg font-bold">{money(group.installment_amount)}</div></Card>
        <Card><div className="text-sm text-slate-500">Members</div><div className="text-lg font-bold">{group.member_count}</div></Card>
        <Card><div className="text-sm text-slate-500">Commission</div><div className="text-lg font-bold">{group.commission_pct}%</div></Card>
      </div>

      <Card title="Members / Tickets">
        <div className="flex justify-end mb-3">
          <Button onClick={() => setShowEnroll(true)}>+ Enroll Member</Button>
        </div>
        <table className="w-full text-sm">
          <thead className="text-slate-500 text-left">
            <tr><th className="py-2">Ticket</th><th>Customer</th><th>Paid</th><th>Pending</th><th>Status</th></tr>
          </thead>
          <tbody>
            {members.map((m: any) => (
              <tr key={m.id} className="border-t border-slate-100">
                <td className="py-2">#{m.ticket_number}</td>
                <td>{m.customer_name} <span className="text-xs text-slate-400">({m.customer_code})</span></td>
                <td>{money(m.paid_amount)}</td>
                <td>{m.pending_count}</td>
                <td><Badge status={m.status} /></td>
              </tr>
            ))}
            {members.length === 0 && <tr><td colSpan={5} className="py-4 text-slate-400">No members enrolled</td></tr>}
          </tbody>
        </table>
      </Card>

      <Card title="Auctions">
        <table className="w-full text-sm">
          <thead className="text-slate-500 text-left">
            <tr><th className="py-2">Cycle</th><th>Date</th><th>Winner</th><th>Prize</th><th>Dividend/Member</th></tr>
          </thead>
          <tbody>
            {auctions.map((a: any) => (
              <tr key={a.id} className="border-t border-slate-100">
                <td className="py-2">#{a.cycle_number}</td>
                <td>{a.auction_date}</td>
                <td>{a.winner_name ?? '—'}</td>
                <td>{money(a.prize_amount)}</td>
                <td>{money(a.dividend_per_member)}</td>
              </tr>
            ))}
            {auctions.length === 0 && <tr><td colSpan={5} className="py-4 text-slate-400">No auctions recorded</td></tr>}
          </tbody>
        </table>
      </Card>

      {showEnroll && (
        <EnrollForm groupId={group.id} defaultInstallment={group.installment_amount}
                    onClose={() => setShowEnroll(false)} onSaved={() => { setShowEnroll(false); load(); }} />
      )}

      {showEdit && (
        <GroupEditForm group={group}
                       onClose={() => setShowEdit(false)}
                       onSaved={() => { setShowEdit(false); load(); }} />
      )}

      {confirmCancel && (
        <Modal title="Cancel Chit Group" onClose={() => setConfirmCancel(false)}>
          <div className="text-sm text-slate-600 bg-amber-50 border border-amber-200 rounded px-3 py-2 mb-3">
            This marks <strong>{group.name}</strong> as <strong>cancelled</strong>. The group and all its
            members, installments, payments and auctions are retained — nothing is deleted.
            Cancelled groups are hidden from active operations.
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirmCancel(false)}>Keep Group</Button>
            <Button variant="danger" onClick={() => changeStatus('cancelled')}>Cancel Group</Button>
          </div>
        </Modal>
      )}
    </div>
  );
}

/**
 * Edit an existing chit group. The group_code is immutable (identity /
 * referential integrity), so it is shown read-only. Everything else is
 * persisted via PATCH /api/groups/:id (admin-only, server-side).
 */
function GroupEditForm({ group, onClose, onSaved }:
  { group: any; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    name: group.name ?? '',
    chit_value: String(group.chit_value ?? ''),
    member_count: String(group.member_count ?? ''),
    installment_amount: String(group.installment_amount ?? ''),
    duration_months: String(group.duration_months ?? ''),
    start_date: (group.start_date ?? '').slice(0, 10),
    auction_day: String(group.auction_day ?? ''),
    auction_frequency: group.auction_frequency ?? 'monthly',
    commission_pct: String(group.commission_pct ?? ''),
    status: group.status ?? 'upcoming',
    description: group.description ?? '',
  });
  const [error, setError] = useState('');
  const set = (k: string) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.patch(`/groups/${group.id}`, {
        name: form.name,
        chit_value: Number(form.chit_value),
        member_count: Number(form.member_count),
        installment_amount: Number(form.installment_amount),
        duration_months: Number(form.duration_months),
        start_date: form.start_date,
        auction_day: form.auction_day === '' ? null : Number(form.auction_day),
        auction_frequency: form.auction_frequency,
        commission_pct: Number(form.commission_pct),
        status: form.status,
        description: form.description,
      });
      onSaved();
    } catch (err: any) { setError(err.message); }
  }

  return (
    <Modal title={`Edit Group — ${group.group_code}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Input label="Group Code (read-only)" value={group.group_code} onChange={() => {}} disabled />
          <Input label="Name" value={form.name} onChange={set('name')} required />
          <Input label="Chit Value" type="number" value={form.chit_value} onChange={set('chit_value')} required />
          <Input label="Member Count" type="number" value={form.member_count} onChange={set('member_count')} required />
          <Input label="Installment Amount" type="number" value={form.installment_amount} onChange={set('installment_amount')} required />
          <Input label="Duration (months)" type="number" value={form.duration_months} onChange={set('duration_months')} required />
          <Input label="Start Date" type="date" value={form.start_date} onChange={set('start_date')} required />
          <Input label="Auction Day" type="number" value={form.auction_day} onChange={set('auction_day')} />
          <Select label="Auction Frequency" value={form.auction_frequency} onChange={set('auction_frequency')}
                  options={[{value:'monthly',label:'Monthly'},{value:'fortnightly',label:'Fortnightly'},{value:'weekly',label:'Weekly'}]} />
          <Input label="Commission %" type="number" value={form.commission_pct} onChange={set('commission_pct')} />
          <Select label="Status" value={form.status} onChange={set('status')}
                  options={[{value:'upcoming',label:'Upcoming'},{value:'active',label:'Active'},{value:'completed',label:'Completed'},{value:'cancelled',label:'Cancelled'}]} />
        </div>
        <Input label="Description" value={form.description} onChange={set('description')} />
        {error && <div className="text-rose-600 text-sm">{error}</div>}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit">Save Changes</Button>
        </div>
      </form>
    </Modal>
  );
}

function EnrollForm({ groupId, defaultInstallment, onClose, onSaved }:
  { groupId: number; defaultInstallment: number; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    customer_id: '', membership_code: '', ticket_number: '',
    joining_date: new Date().toISOString().slice(0, 10), installment_amount: String(defaultInstallment),
  });
  const [error, setError] = useState('');
  const set = (k: string) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.post(`/groups/${groupId}/members`, {
        ...form,
        customer_id: Number(form.customer_id),
        ticket_number: Number(form.ticket_number),
        installment_amount: Number(form.installment_amount),
      });
      onSaved();
    } catch (err: any) { setError(err.message); }
  }

  return (
    <Modal title="Enroll Member" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <Input label="Customer ID" type="number" value={form.customer_id} onChange={set('customer_id')} required />
        <Input label="Membership Code" value={form.membership_code} onChange={set('membership_code')} required />
        <Input label="Ticket Number" type="number" value={form.ticket_number} onChange={set('ticket_number')} required />
        <Input label="Installment Amount" type="number" value={form.installment_amount} onChange={set('installment_amount')} required />
        <Input label="Joining Date" type="date" value={form.joining_date} onChange={set('joining_date')} required />
        {error && <div className="text-rose-600 text-sm">{error}</div>}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit">Enroll</Button>
        </div>
      </form>
    </Modal>
  );
}
