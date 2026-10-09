export type Role = 'admin' | 'staff' | 'agent';

export interface AuthUser {
  id?: number;
  sub?: number;
  username: string;
  name: string;
  role: Role;
  email?: string;
}

export interface Customer {
  id: number;
  customer_code: string;
  full_name: string;
  phone: string;
  email?: string;
  address?: string;
  assigned_agent_id?: number;
  joining_date: string;
  is_active: boolean;
}

export interface ChitGroup {
  id: number;
  group_code: string;
  name: string;
  chit_value: number;
  member_count: number;
  installment_amount: number;
  duration_months: number;
  start_date: string;
  status: 'upcoming' | 'active' | 'completed' | 'cancelled';
  commission_pct: number;
  description?: string;
}

export interface Installment {
  id: number;
  membership_id: number;
  group_id: number;
  cycle_number: number;
  due_date: string;
  base_amount: number;
  dividend_deduction: number;
  net_due: number;
  paid_amount: number;
  status: 'pending' | 'partially_paid' | 'paid' | 'overdue';
  customer_name?: string;
  customer_code?: string;
  group_name?: string;
  ticket_number?: number;
}

export interface DashboardSummary {
  collectionToday: { total: number; count: number };
  outstanding: { total: number };
  activeGroups?: number;
  totalCustomers?: number;
  expenseThisMonth?: number;
}
