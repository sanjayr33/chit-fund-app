import { useEffect, useState } from 'react';
import { api, money } from '../../lib/api.ts';
import { Card, Button, Input, Select } from '../../components/ui.tsx';
import type { ChitGroup } from '../../lib/types.ts';

/** Mirror of server/domain.ts computeAuction for a live client-side preview. */
function previewAuction(chitValue: number, bidDiscount: number, commissionPct: number, memberCount: number) {
  const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
  const commissionAmount = round2((chitValue * commissionPct) / 100);
  const prizeAmount = round2(chitValue - bidDiscount);
  const totalDividend = round2(bidDiscount - commissionAmount);
  const dividendPerMember = round2(Math.max(totalDividend, 0) / memberCount);
  return { commissionAmount, prizeAmount, totalDividend, dividendPerMember };
}

export default function Auctions() {
  const [groups, setGroups] = useState<ChitGroup[]>([]);
  const [groupId, setGroupId] = useState('');
  const [members, setMembers] = useState<any[]>([]);
  const [auctions, setAuctions] = useState<any[]>([]);
  const [form, setForm] = useState({
    cycle_number: '1', auction_date: new Date().toISOString().slice(0, 10),
    winner_membership_id: '', bid_discount: '', remarks: '',
  });
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const set = (k: string) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  useEffect(() => { api.get<ChitGroup[]>('/groups').then(setGroups); }, []);

  async function loadGroup(id: string) {
    setGroupId(id);
    if (!id) return;
    const detail = await api.get(`/groups/${id}`);
    setMembers(detail.members);
    setAuctions(detail.auctions);
  }

  const group = groups.find((g) => String(g.id) === groupId);
  const preview = group && form.bid_discount
    ? previewAuction(Number(group.chit_value), Number(form.bid_discount), Number(group.commission_pct), Number(group.member_count))
    : null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(''); setMsg('');
    try {
      const res = await api.post('/auctions', {
        group_id: Number(groupId),
        cycle_number: Number(form.cycle_number),
        auction_date: form.auction_date,
        winner_membership_id: form.winner_membership_id ? Number(form.winner_membership_id) : undefined,
        bid_discount: Number(form.bid_discount),
        remarks: form.remarks || undefined,
      });
      setMsg(`Auction recorded. Prize ${money(res.prizeAmount)}, dividend/member ${money(res.dividendPerMember)}.`);
      loadGroup(groupId);
    } catch (err: any) { setError(err.message); }
  }

  async function applyDividend(auctionId: number) {
    try { await api.post(`/auctions/${auctionId}/apply-dividend`); setMsg('Dividend applied to members\u2019 next dues.'); loadGroup(groupId); }
    catch (err: any) { setError(err.message); }
  }

  return (
    <div className="space-y-5">
      <h2 className="text-lg font-semibold text-slate-800">Auctions & Dividends</h2>

      <Card title="Record an Auction">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <form onSubmit={submit} className="space-y-3">
            <Select label="Chit Group" value={groupId} onChange={loadGroup}
              options={[{value:'',label:'Select a group…'}, ...groups.map((g) => ({ value: String(g.id), label: `${g.name} (${g.group_code})` }))]} />
            <div className="grid grid-cols-2 gap-3">
              <Input label="Cycle Number" type="number" value={form.cycle_number} onChange={set('cycle_number')} required />
              <Input label="Auction Date" type="date" value={form.auction_date} onChange={set('auction_date')} required />
            </div>
            <Select label="Winner (membership)" value={form.winner_membership_id} onChange={set('winner_membership_id')}
              options={[{value:'',label:'— none yet —'}, ...members.map((m) => ({ value: String(m.id), label: `#${m.ticket_number} ${m.customer_name}` }))]} />
            <Input label="Bid Discount" type="number" value={form.bid_discount} onChange={set('bid_discount')} required />
            <Input label="Remarks" value={form.remarks} onChange={set('remarks')} />
            {error && <div className="text-rose-600 text-sm">{error}</div>}
            {msg && <div className="text-emerald-600 text-sm">{msg}</div>}
            <Button type="submit" disabled={!groupId}>Record Auction</Button>
          </form>

          <div className="bg-slate-50 rounded-lg p-4">
            <div className="font-medium text-slate-700 mb-3">Calculation Preview</div>
            {group ? (
              <dl className="text-sm space-y-2">
                <Row label="Chit Value" value={money(group.chit_value)} />
                <Row label="Commission %" value={`${group.commission_pct}%`} />
                <Row label="Members" value={String(group.member_count)} />
                <hr className="my-2" />
                {preview ? (
                  <>
                    <Row label="Prize Amount" value={money(preview.prizeAmount)} strong />
                    <Row label="Commission" value={money(preview.commissionAmount)} />
                    <Row label="Total Dividend" value={money(preview.totalDividend)} />
                    <Row label="Dividend / Member" value={money(preview.dividendPerMember)} strong />
                  </>
                ) : <div className="text-slate-400">Enter a bid discount to preview.</div>}
              </dl>
            ) : <div className="text-slate-400 text-sm">Select a group to begin.</div>}
          </div>
        </div>
      </Card>

      {auctions.length > 0 && (
        <Card title="Recorded Auctions">
          <table className="w-full text-sm">
            <thead className="text-slate-500 text-left">
              <tr><th className="py-2">Cycle</th><th>Date</th><th>Winner</th><th>Prize</th><th>Dividend/Member</th><th></th></tr>
            </thead>
            <tbody>
              {auctions.map((a) => (
                <tr key={a.id} className="border-t border-slate-100">
                  <td className="py-2">#{a.cycle_number}</td>
                  <td>{a.auction_date}</td>
                  <td>{a.winner_name ?? '—'}</td>
                  <td>{money(a.prize_amount)}</td>
                  <td>{money(a.dividend_per_member)}</td>
                  <td><Button variant="ghost" onClick={() => applyDividend(a.id)}>Apply Dividend</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-slate-500">{label}</dt>
      <dd className={`text-right ${strong ? 'font-bold text-[#1f5fd1]' : 'text-slate-700'}`}>{value}</dd>
    </div>
  );
}
