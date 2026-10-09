import { useEffect, useRef, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import {
  LayoutDashboard, Users, Boxes, Receipt, Gavel, Wallet,
  FileBarChart, Settings, Bell, ClipboardList, LogOut, Banknote, ChevronDown, UserCircle,
} from 'lucide-react';
import { api } from '../lib/api.ts';
import { useAuth } from '../context/AuthContext.tsx';
import type { Role } from '../lib/types.ts';

interface NavItem { to: string; label: string; icon: ReactNode; roles: Role[]; section?: string; }

const NAV: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: <LayoutDashboard size={17} />, roles: ['admin', 'staff'] },
  { to: '/customers', label: 'Customers', icon: <Users size={17} />, roles: ['admin', 'staff'] },
  { to: '/groups', label: 'Chit Groups', icon: <Boxes size={17} />, roles: ['admin', 'staff'] },
  { to: '/collections', label: 'Collections', icon: <Receipt size={17} />, roles: ['admin', 'staff'] },
  { to: '/auctions', label: 'Auctions', icon: <Gavel size={17} />, roles: ['admin'] },
  { to: '/expenses', label: 'Expenses', icon: <Wallet size={17} />, roles: ['admin'] },
  { to: '/reports', label: 'Reports', icon: <FileBarChart size={17} />, roles: ['admin', 'staff'] },
  { to: '/users', label: 'Users', icon: <ClipboardList size={17} />, roles: ['admin'], section: 'Administration' },
  { to: '/audit', label: 'Audit Log', icon: <ClipboardList size={17} />, roles: ['admin'] },
  { to: '/settings', label: 'Settings', icon: <Settings size={17} />, roles: ['admin'] },
  { to: '/agent', label: 'My Dashboard', icon: <LayoutDashboard size={17} />, roles: ['agent'] },
  { to: '/agent/collections', label: 'Collection Sheet', icon: <Banknote size={17} />, roles: ['agent'] },
  { to: '/agent/customers', label: 'My Customers', icon: <Users size={17} />, roles: ['agent'] },
  { to: '/agent/profile', label: 'My Profile', icon: <UserCircle size={17} />, roles: ['agent'] },
];

const roleLabel: Record<Role, string> = { admin: 'Administrator', staff: 'Staff', agent: 'Field Agent' };

export function Layout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [unread, setUnread] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Real unread notification count (no fake indicator). Refreshes periodically.
  useEffect(() => {
    if (!user) return;
    let active = true;
    const fetchCount = () => {
      api.get<any[]>('/notifications')
        .then((rows) => { if (active) setUnread(rows.filter((n) => !n.is_read).length); })
        .catch(() => { /* ignore – badge just stays as-is */ });
    };
    fetchCount();
    const id = setInterval(fetchCount, 60_000);
    return () => { active = false; clearInterval(id); };
  }, [user]);

  // Close the profile menu on outside-click or Escape.
  useEffect(() => {
    if (!menuOpen) return;
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuOpen(false); };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onClick); document.removeEventListener('keydown', onKey); };
  }, [menuOpen]);

  if (!user) return null;

  const items = NAV.filter((n) => n.roles.includes(user.role));
  const initials = user.name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  const notifPath = user.role === 'agent' ? '/agent/notifications' : '/notifications';

  return (
    <div className="flex h-screen bg-[#f1f3f6]">
      {/* Sidebar */}
      <aside className="w-60 bg-white border-r border-slate-200 flex flex-col shrink-0">
        <div className="h-14 px-4 flex items-center gap-2.5 border-b border-slate-200">
          <img src="/logo.png" alt="Chit Fund Management" className="h-8 w-auto shrink-0" />
          <div className="leading-tight">
            <div className="font-semibold text-slate-800 text-sm">Chit Fund</div>
            <div className="text-[11px] text-slate-400">Management</div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto py-2">
          {items.map((item) => (
            <div key={item.to}>
              {item.section && (
                <div className="px-4 pt-4 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {item.section}
                </div>
              )}
              <NavLink
                to={item.to}
                end={item.to === '/' || item.to === '/agent'}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 mx-2 px-3 py-2 rounded text-sm transition-colors ${
                    isActive
                      ? 'bg-blue-50 text-[#1f5fd1] font-medium'
                      : 'text-slate-600 hover:bg-slate-50'
                  }`
                }
              >
                <span className="shrink-0">{item.icon}</span>
                {item.label}
              </NavLink>
            </div>
          ))}
        </nav>

        {/* Profile (bottom-left) — holds Sign out */}
        <div className="border-t border-slate-200 p-2 relative" ref={menuRef}>
          <button
            onClick={() => setMenuOpen((o) => !o)}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            className="w-full flex items-center gap-2 rounded px-2 py-2 hover:bg-slate-50 transition-colors"
          >
            <div className="w-8 h-8 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center text-xs font-semibold shrink-0">
              {initials}
            </div>
            <div className="leading-tight text-left flex-1 min-w-0">
              <div className="text-sm font-medium text-slate-700 truncate">{user.name}</div>
              <div className="text-[11px] text-slate-400">{roleLabel[user.role]}</div>
            </div>
            <ChevronDown size={14} className={`text-slate-400 transition-transform ${menuOpen ? 'rotate-180' : ''}`} />
          </button>

          {menuOpen && (
            <div role="menu"
                 className="absolute left-2 right-2 bottom-full mb-1.5 bg-white border border-slate-200 rounded-md shadow-lg py-1 z-20 animate-fade-in">
              <div className="px-3 py-2.5 border-b border-slate-100">
                <div className="text-sm font-medium text-slate-800 truncate">{user.name}</div>
                <div className="text-xs text-slate-400 truncate">{user.email ?? user.username}</div>
                <div className="mt-1 inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-blue-50 text-[#1f5fd1] ring-1 ring-inset ring-blue-200">
                  {roleLabel[user.role]}
                </div>
              </div>
              <button
                role="menuitem"
                onClick={() => { setMenuOpen(false); logout(); navigate('/login'); }}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-rose-50 hover:text-rose-600 transition-colors"
              >
                <LogOut size={15} /> Sign out
              </button>
            </div>
          )}
        </div>
      </aside>

      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top bar */}
        <header className="h-14 bg-white border-b border-slate-200 px-6 flex items-center justify-between no-print shrink-0">
          <div className="text-sm text-slate-400">
            <span className="text-slate-600 font-medium">{roleLabel[user.role]}</span> workspace
          </div>
          <div className="flex items-center gap-4">
            <NavLink to={notifPath}
                     aria-label={`Notifications${unread ? ` (${unread} unread)` : ''}`}
                     className="relative text-slate-400 hover:text-slate-600 transition-colors">
              <Bell size={19} />
              {unread > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[16px] h-4 px-1 bg-rose-500 text-white text-[10px] font-semibold rounded-full flex items-center justify-center">
                  {unread > 9 ? '9+' : unread}
                </span>
              )}
            </NavLink>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-6">
          <div className="animate-fade-in max-w-[1400px] mx-auto">{children}</div>
        </main>
      </div>
    </div>
  );
}
