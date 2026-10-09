import { Routes, Route, Navigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from './context/AuthContext.tsx';
import { Layout } from './components/Layout.tsx';
import type { Role } from './lib/types.ts';

import Login from './views/Login.tsx';
import Home from './views/Home.tsx';
import Dashboard from './views/shared/Dashboard.tsx';
import Customers from './views/shared/Customers.tsx';
import CustomerDetail from './views/shared/CustomerDetail.tsx';
import Groups from './views/shared/Groups.tsx';
import GroupDetail from './views/shared/GroupDetail.tsx';
import Collections from './views/shared/Collections.tsx';
import Expenses from './views/shared/Expenses.tsx';
import Reports from './views/shared/Reports.tsx';
import Notifications from './views/shared/Notifications.tsx';

import Auctions from './views/admin/Auctions.tsx';
import UsersView from './views/admin/Users.tsx';
import AuditLog from './views/admin/AuditLog.tsx';
import SettingsView from './views/admin/Settings.tsx';

import AgentDashboard from './views/agent/AgentDashboard.tsx';
import AgentCollections from './views/agent/AgentCollections.tsx';
import AgentCustomers from './views/agent/AgentCustomers.tsx';
import AgentProfile from './views/agent/AgentProfile.tsx';

/** Guard: requires auth and (optionally) a specific set of roles. */
function Protected({ roles, children }: { roles?: Role[]; children: ReactNode }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/home" replace />;
  if (roles && !roles.includes(user.role)) {
    // Send agents to their workspace; everyone else to the shared dashboard.
    return <Navigate to={user.role === 'agent' ? '/agent' : '/'} replace />;
  }
  return <Layout>{children}</Layout>;
}

export default function App() {
  const { user } = useAuth();

  return (
    <Routes>
      {/* Public landing page */}
      <Route path="/home" element={user ? <Navigate to="/" replace /> : <Home />} />
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />

      {/* Shared (admin + staff) */}
      <Route path="/" element={<Protected roles={['admin', 'staff']}><Dashboard /></Protected>} />
      <Route path="/customers" element={<Protected roles={['admin', 'staff']}><Customers /></Protected>} />
      <Route path="/customers/:id" element={<Protected roles={['admin', 'staff']}><CustomerDetail /></Protected>} />
      <Route path="/groups" element={<Protected roles={['admin', 'staff']}><Groups /></Protected>} />
      <Route path="/groups/:id" element={<Protected roles={['admin', 'staff']}><GroupDetail /></Protected>} />
      <Route path="/collections" element={<Protected roles={['admin', 'staff']}><Collections /></Protected>} />
      <Route path="/expenses" element={<Protected roles={['admin']}><Expenses /></Protected>} />
      <Route path="/reports" element={<Protected roles={['admin', 'staff']}><Reports /></Protected>} />
      <Route path="/notifications" element={<Protected><Notifications /></Protected>} />

      {/* Admin-only */}
      <Route path="/auctions" element={<Protected roles={['admin']}><Auctions /></Protected>} />
      <Route path="/users" element={<Protected roles={['admin']}><UsersView /></Protected>} />
      <Route path="/audit" element={<Protected roles={['admin']}><AuditLog /></Protected>} />
      <Route path="/settings" element={<Protected roles={['admin']}><SettingsView /></Protected>} />

      {/* Agent workspace */}
      <Route path="/agent" element={<Protected roles={['agent']}><AgentDashboard /></Protected>} />
      <Route path="/agent/collections" element={<Protected roles={['agent']}><AgentCollections /></Protected>} />
      <Route path="/agent/customers" element={<Protected roles={['agent']}><AgentCustomers /></Protected>} />
      <Route path="/agent/profile" element={<Protected roles={['agent']}><AgentProfile /></Protected>} />
      <Route path="/agent/notifications" element={<Protected roles={['agent']}><Notifications /></Protected>} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
