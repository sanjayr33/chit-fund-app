import { money } from '../lib/api.ts';
import { Button, Modal } from './ui.tsx';

/** Printable payment receipt. Uses the .printable class from index.css. */
export function Receipt({ data, onClose }: { data: any; onClose: () => void }) {
  /**
   * Download the receipt as a self-contained HTML file (no external deps,
   * works offline, opens/prints in any browser). The filename uses the unique
   * receipt number.
   */
  function download() {
    const rows: [string, string][] = [
      ['Receipt No', data.receipt_number],
      ['Date', data.payment_date],
      ['Customer', `${data.customer_name} (${data.customer_code})`],
      ['Group', data.group_name],
      ['Ticket / Cycle', `#${data.ticket_number} / Cycle ${data.cycle_number}`],
      ['Amount Paid', money(data.amount)],
      ['Remaining Balance', money(data.remaining_balance)],
      ['Mode', String(data.mode).replace('_', ' ')],
      ...(data.transaction_ref ? [['Reference', String(data.transaction_ref)] as [string, string]] : []),
      ['Collected By', data.collector_name ?? '—'],
    ];
    const esc = (s: string) =>
      String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const html = `<!doctype html>
<html><head><meta charset="utf-8"><title>Receipt ${esc(data.receipt_number)}</title>
<style>
  body{font-family:Inter,Arial,sans-serif;color:#1a2233;max-width:420px;margin:32px auto;padding:0 16px}
  .head{text-align:center;border-bottom:1px solid #e4e7ec;padding-bottom:12px;margin-bottom:12px}
  .head .co{font-size:18px;font-weight:700}
  .head .sub{font-size:12px;color:#5b6472}
  dl{font-size:14px}
  .r{display:flex;justify-content:space-between;gap:16px;padding:3px 0}
  .r dt{color:#5b6472}
  .r dd{margin:0;text-align:right;font-weight:500}
  .r.strong dd{font-weight:700;color:#1f5fd1}
  .foot{font-size:12px;color:#9aa3af;text-align:center;margin-top:16px;padding-top:12px;border-top:1px solid #e4e7ec}
</style></head>
<body>
  <div class="head"><div class="co">Sunrise Chits Pvt Ltd</div><div class="sub">Payment Receipt</div></div>
  <dl>
    ${rows.map(([k, v]) => `<div class="r${k === 'Amount Paid' ? ' strong' : ''}"><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('\n    ')}
  </dl>
  <div class="foot">Thank you. This is a computer-generated receipt.</div>
</body></html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `receipt-${data.receipt_number}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  return (
    <Modal title="Payment Receipt" onClose={onClose}>
      <div className="printable">
        <div className="text-center border-b pb-3 mb-3">
          <div className="text-lg font-bold text-slate-800">Sunrise Chits Pvt Ltd</div>
          <div className="text-xs text-slate-500">Payment Receipt</div>
        </div>
        <dl className="text-sm space-y-1.5">
          <Row label="Receipt No" value={data.receipt_number} />
          <Row label="Date" value={data.payment_date} />
          <Row label="Customer" value={`${data.customer_name} (${data.customer_code})`} />
          <Row label="Group" value={data.group_name} />
          <Row label="Ticket / Cycle" value={`#${data.ticket_number} / Cycle ${data.cycle_number}`} />
          <Row label="Amount Paid" value={money(data.amount)} strong />
          <Row label="Remaining Balance" value={money(data.remaining_balance)} />
          <Row label="Mode" value={String(data.mode).replace('_', ' ')} />
          {data.transaction_ref && <Row label="Reference" value={data.transaction_ref} />}
          <Row label="Collected By" value={data.collector_name ?? '—'} />
        </dl>
        <div className="text-xs text-slate-400 text-center mt-4 pt-3 border-t">
          Thank you. This is a computer-generated receipt.
        </div>
      </div>
      <div className="flex justify-end gap-2 pt-4 no-print">
        <Button variant="secondary" onClick={onClose}>Close</Button>
        <Button variant="secondary" onClick={download}>Download</Button>
        <Button onClick={() => window.print()}>Print</Button>
      </div>
    </Modal>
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
