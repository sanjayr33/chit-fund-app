import { useEffect, useState } from 'react';
import { api } from '../../lib/api.ts';
import { Button, Input, Select, Modal, Badge } from '../../components/ui.tsx';

const ROLES = [
  { value: 'admin', label: 'Admin' },
  { value: 'staff', label: 'Staff' },
  { value: 'agent', label: 'Field Agent' },
];

export default function Users() {
  const [users, setUsers] = useState<any[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editUser, setEditUser] = useState<any | null>(null);
  const [error, setError] = useState('');

  async function load() {
    try { setUsers(await api.get('/users')); }
    catch (e: any) { setError(e.message); }
  }
  useEffect(() => { load(); }, []);

  async function toggleActive(u: any) {
    try { await api.patch(`/users/${u.id}`, { is_active: !u.is_active }); load(); }
    catch (e: any) { setError(e.message); }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-slate-800">Users</h2>
        <Button onClick={() => setShowForm(true)}>+ New User</Button>
      </div>
      {error && <div className="text-rose-600 text-sm">{error}</div>}

      <div className="bg-white rounded-md border border-slate-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-500 text-left">
            <tr><th className="px-4 py-3 font-medium">Name</th><th className="px-4 py-3 font-medium">Username</th>
              <th className="px-4 py-3 font-medium">Role</th><th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium text-right">Actions</th></tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-t border-slate-100">
                <td className="px-4 py-3 font-medium text-slate-700">{u.full_name}</td>
                <td className="px-4 py-3 font-mono text-xs">{u.username}</td>
                <td className="px-4 py-3 capitalize">{u.role}</td>
                <td className="px-4 py-3"><Badge status={u.is_active ? 'active' : 'cancelled'} /></td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-1">
                    <Button variant="ghost" onClick={() => setEditUser(u)}>Edit</Button>
                    <Button variant="ghost" onClick={() => toggleActive(u)}>
                      {u.is_active ? 'Deactivate' : 'Activate'}
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showForm && <UserForm onClose={() => setShowForm(false)} onSaved={() => { setShowForm(false); load(); }} />}
      {editUser && (
        <UserEditForm user={editUser}
          onClose={() => setEditUser(null)}
          onSaved={() => { setEditUser(null); load(); }} />
      )}
    </div>
  );
}

function UserForm({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({ username: '', password: '', full_name: '', email: '', phone: '', role: 'staff', commission_pct: '0' });
  const [error, setError] = useState('');
  const set = (k: string) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try { await api.post('/users', { ...form, commission_pct: Number(form.commission_pct) }); onSaved(); }
    catch (err: any) { setError(err.message); }
  }

  return (
    <Modal title="New User" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <Input label="Full Name" value={form.full_name} onChange={set('full_name')} required />
        <Input label="Username" value={form.username} onChange={set('username')} required />
        <Input label="Password" type="password" value={form.password} onChange={set('password')} required />
        <Input label="Email" value={form.email} onChange={set('email')} />
        <Input label="Phone" value={form.phone} onChange={set('phone')} />
        <Select label="Role" value={form.role} onChange={set('role')} options={ROLES} />
        {form.role === 'agent' && (
          <Input label="Commission %" type="number" value={form.commission_pct} onChange={set('commission_pct')} />
        )}
        {error && <div className="text-rose-600 text-sm">{error}</div>}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit">Create User</Button>
        </div>
      </form>
    </Modal>
  );
}

/**
 * Edit an existing user: update profile (name/email/phone), change role, and
 * optionally reset the password. Leaving the password blank keeps it unchanged.
 * All of this is persisted via PATCH /api/users/:id (admin-only, server-side).
 */
function UserEditForm({ user, onClose, onSaved }: { user: any; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    full_name: user.full_name ?? '',
    email: user.email ?? '',
    phone: user.phone ?? '',
    role: user.role ?? 'staff',
    password: '',
    commission_pct: String(user.commission_pct ?? '0'),
  });
  const [error, setError] = useState('');
  const set = (k: string) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      // Only send a password when the admin actually typed a new one.
      const payload: Record<string, unknown> = {
        full_name: form.full_name,
        email: form.email,
        phone: form.phone,
        role: form.role,
        commission_pct: Number(form.commission_pct),
      };
      if (form.password.trim()) payload.password = form.password;
      await api.patch(`/users/${user.id}`, payload);
      onSaved();
    } catch (err: any) { setError(err.message); }
  }

  return (
    <Modal title={`Edit User — ${user.username}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <Input label="Full Name" value={form.full_name} onChange={set('full_name')} required />
        <Input label="Email" value={form.email} onChange={set('email')} />
        <Input label="Phone" value={form.phone} onChange={set('phone')} />
        <Select label="Role" value={form.role} onChange={set('role')} options={ROLES} />
        {form.role === 'agent' && (
          <Input label="Commission %" type="number" value={form.commission_pct} onChange={set('commission_pct')} />
        )}
        <Input label="Reset Password (leave blank to keep current)" type="password"
               value={form.password} onChange={set('password')} />
        {error && <div className="text-rose-600 text-sm">{error}</div>}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit">Save Changes</Button>
        </div>
      </form>
    </Modal>
  );
}
