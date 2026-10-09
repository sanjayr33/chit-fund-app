import { useEffect, useState } from 'react';
import { api } from '../../lib/api.ts';
import { Card, Button } from '../../components/ui.tsx';
import {
  Clock, AlertTriangle, Gavel, Trophy, Megaphone, Check, type LucideIcon,
} from 'lucide-react';

const typeMeta: Record<string, { icon: LucideIcon; tint: string }> = {
  due_soon:      { icon: Clock,         tint: 'bg-amber-50 text-amber-600' },
  overdue:       { icon: AlertTriangle, tint: 'bg-rose-50 text-rose-600' },
  auction_soon:  { icon: Gavel,         tint: 'bg-blue-50 text-blue-600' },
  prize_pending: { icon: Trophy,        tint: 'bg-violet-50 text-violet-600' },
  general:       { icon: Megaphone,     tint: 'bg-slate-100 text-slate-500' },
};

export default function Notifications() {
  const [items, setItems] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  async function load() {
    try { setItems(await api.get('/notifications')); }
    catch (e: any) { setError(e.message); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  async function markRead(id: number) {
    await api.patch(`/notifications/${id}/read`);
    load();
  }

  async function markAll() {
    const unread = items.filter((n) => !n.is_read);
    await Promise.all(unread.map((n) => api.patch(`/notifications/${n.id}/read`)));
    load();
  }

  const unreadCount = items.filter((n) => !n.is_read).length;

  return (
    <div className="space-y-4 max-w-2xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-slate-800">Notifications</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {unreadCount > 0 ? `${unreadCount} unread` : 'You are all caught up'}
          </p>
        </div>
        {unreadCount > 0 && <Button variant="secondary" onClick={markAll}>Mark all read</Button>}
      </div>

      {error && <div className="text-rose-600 text-sm">{error}</div>}

      {loading ? (
        <Card><div className="text-sm text-slate-400">Loading…</div></Card>
      ) : items.length === 0 ? (
        <Card><div className="text-sm text-slate-400 text-center py-6">No notifications.</div></Card>
      ) : (
        <div className="bg-white rounded-md border border-slate-200 divide-y divide-slate-100">
          {items.map((n) => {
            const meta = typeMeta[n.type] ?? typeMeta.general;
            const Icon = meta.icon;
            return (
              <div key={n.id} className={`flex items-start gap-3 p-4 ${n.is_read ? '' : 'bg-blue-50/40'}`}>
                <div className={`w-8 h-8 rounded ${meta.tint} flex items-center justify-center shrink-0`}>
                  <Icon size={16} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-slate-800 text-sm">{n.title}</span>
                    {!n.is_read && <span className="w-1.5 h-1.5 rounded-full bg-[#1f5fd1] shrink-0" />}
                  </div>
                  <div className="text-sm text-slate-500">{n.message}</div>
                  <div className="text-xs text-slate-400 mt-1">{n.created_at}</div>
                </div>
                {!n.is_read && (
                  <button onClick={() => markRead(n.id)}
                          className="flex items-center gap-1 text-xs text-[#1f5fd1] hover:underline shrink-0">
                    <Check size={13} /> Mark read
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
