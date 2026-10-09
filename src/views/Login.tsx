import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.tsx';
import { Button, Input } from '../components/ui.tsx';
import { ShieldCheck, Receipt, Gavel } from 'lucide-react';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(username, password);
      navigate('/');
    } catch (err: any) {
      setError(err.message ?? 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex bg-[#f1f3f6]">
      {/* Left: brand panel (light, flat — like real business software) */}
      <div className="hidden lg:flex flex-col justify-between w-1/2 bg-white border-r border-slate-200 p-12">
        <div className="flex items-center gap-2.5">
          <img src="/logo.png" alt="Chit Fund Management" className="h-9 w-auto" />
          <span className="font-semibold text-slate-800">Chit Fund Management</span>
        </div>

        <div>
          <h2 className="text-2xl font-semibold text-slate-800 leading-snug">
            Chit Fund<br />Management System
          </h2>
          <p className="text-sm text-slate-500 mt-3 max-w-sm leading-relaxed">
            Administer customers, chit groups, collections, auctions and
            payouts — with role-based access for admins, staff and field agents.
          </p>
          <div className="mt-8 space-y-3 max-w-sm">
            {[
              { icon: <ShieldCheck size={16} />, text: 'Server-side authorization & role-based access' },
              { icon: <Receipt size={16} />, text: 'Transactional collections with printable receipts' },
              { icon: <Gavel size={16} />, text: 'Automated auction, dividend & prize calculations' },
            ].map((f, i) => (
              <div key={i} className="flex items-center gap-3 text-sm text-slate-600">
                <span className="w-8 h-8 rounded bg-slate-100 text-slate-500 flex items-center justify-center shrink-0">{f.icon}</span>
                {f.text}
              </div>
            ))}
          </div>
        </div>

        <div className="text-xs text-slate-400">© {new Date().getFullYear()} Chit Fund Management</div>
      </div>

      {/* Right: sign-in form */}
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="lg:hidden flex items-center gap-2.5 mb-8 justify-center">
            <img src="/logo.png" alt="Chit Fund Management" className="h-9 w-auto" />
            <span className="font-semibold text-slate-800">Chit Fund Management</span>
          </div>

          <h1 className="text-xl font-semibold text-slate-800">Sign in</h1>
          <p className="text-sm text-slate-500 mb-6">Enter your credentials to continue.</p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input label="Username" value={username} onChange={setUsername} placeholder="e.g. admin" required />
            <Input label="Password" value={password} onChange={setPassword} type="password" placeholder="••••••••" required />
            {error && <div className="text-sm text-rose-600 bg-rose-50 border border-rose-200 rounded px-3 py-2">{error}</div>}
            <Button type="submit" disabled={loading} className="w-full">
              {loading ? 'Signing in…' : 'Sign in'}
            </Button>
          </form>

          <div className="mt-6 rounded border border-slate-200 bg-white p-3">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-1.5">Demo accounts</div>
            <div className="grid grid-cols-3 gap-2 text-xs text-slate-600">
              <div><div className="font-medium text-slate-700">Admin</div>admin / admin123</div>
              <div><div className="font-medium text-slate-700">Staff</div>staff / staff123</div>
              <div><div className="font-medium text-slate-700">Agent</div>agent / agent123</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
