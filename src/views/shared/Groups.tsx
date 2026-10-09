import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, money } from '../../lib/api.ts';
import { Button, Input, Select, Modal, Badge } from '../../components/ui.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import type { ChitGroup } from '../../lib/types.ts';

export default function Groups() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [groups, setGroups] = useState<ChitGroup[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState('');

  async function load() {
    try { setGroups(await api.get<ChitGroup[]>('/groups')); }
    catch (e: any) { setError(e.message); }
  }
  useEffect(() => { load(); }, []);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-slate-800">Chit Groups</h2>
        {user?.role === 'admin' && <Button onClick={() => setShowForm(true)}>+ New Group</Button>}
      </div>
      {error && <div className="text-rose-600 text-sm">{error}</div>}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {groups.map((g) => (
          <div key={g.id} onClick={() => navigate(`/groups/${g.id}`)}
               className="bg-white rounded-md border border-slate-200 p-5 cursor-pointer hover:border-slate-300 transition-colors">
            <div className="flex items-start justify-between mb-2">
              <div>
                <div className="font-semibold text-slate-800">{g.name}</div>
                <div className="text-xs font-mono text-slate-400">{g.group_code}</div>
              </div>
              <Badge status={g.status} />
            </div>
            <dl className="text-sm space-y-1 mt-3">
              <div className="flex justify-between"><dt className="text-slate-500">Chit Value</dt><dd className="font-medium">{money(g.chit_value)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Members</dt><dd className="font-medium">{g.member_count}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Installment</dt><dd className="font-medium">{money(g.installment_amount)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Duration</dt><dd className="font-medium">{g.duration_months} mo</dd></div>
            </dl>
          </div>
        ))}
        {groups.length === 0 && <div className="col-span-full text-center py-12 text-slate-400">No groups yet. Create one to get started.</div>}
      </div>

      {showForm && <GroupForm onClose={() => setShowForm(false)} onSaved={() => { setShowForm(false); load(); }} />}
    </div>
  );
}

function GroupForm({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    group_code: '', name: '', chit_value: '', member_count: '', installment_amount: '',
    duration_months: '', start_date: new Date().toISOString().slice(0, 10),
    auction_day: '5', commission_pct: '5', status: 'upcoming', description: '',
  });
  const [error, setError] = useState('');
  const set = (k: string) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.post('/groups', {
        ...form,
        chit_value: Number(form.chit_value),
        member_count: Number(form.member_count),
        installment_amount: Number(form.installment_amount),
        duration_months: Number(form.duration_months),
        auction_day: Number(form.auction_day),
        commission_pct: Number(form.commission_pct),
      });
      onSaved();
    } catch (err: any) { setError(err.message); }
  }

  return (
    <Modal title="New Chit Group" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Input label="Group Code" value={form.group_code} onChange={set('group_code')} required />
          <Input label="Name" value={form.name} onChange={set('name')} required />
          <Input label="Chit Value" type="number" value={form.chit_value} onChange={set('chit_value')} required />
          <Input label="Member Count" type="number" value={form.member_count} onChange={set('member_count')} required />
          <Input label="Installment Amount" type="number" value={form.installment_amount} onChange={set('installment_amount')} required />
          <Input label="Duration (months)" type="number" value={form.duration_months} onChange={set('duration_months')} required />
          <Input label="Start Date" type="date" value={form.start_date} onChange={set('start_date')} required />
          <Input label="Auction Day" type="number" value={form.auction_day} onChange={set('auction_day')} />
          <Input label="Commission %" type="number" value={form.commission_pct} onChange={set('commission_pct')} />
          <Select label="Status" value={form.status} onChange={set('status')}
                  options={[{value:'upcoming',label:'Upcoming'},{value:'active',label:'Active'}]} />
        </div>
        <Input label="Description" value={form.description} onChange={set('description')} />
        {error && <div className="text-rose-600 text-sm">{error}</div>}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit">Create Group</Button>
        </div>
      </form>
    </Modal>
  );
}
