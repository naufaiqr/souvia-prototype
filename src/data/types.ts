export const TASK_STATUSES = [
  'Backlog',
  'Siap dikerjakan',
  'Dikerjakan',
  'Review',
  'Selesai',
] as const;

export type TaskStatus = (typeof TASK_STATUSES)[number];
export const PRIORITIES = ['Rendah', 'Normal', 'Tinggi', 'Mendesak'] as const;
export type Priority = (typeof PRIORITIES)[number];
export const DIVISIONS = ['Operasional', 'Marketing', 'Sales', 'Produksi', 'Finance'] as const;
export type Division = (typeof DIVISIONS)[number];
export type Period = 'today' | 'last_7_days' | 'this_month' | 'all';
export type TrendMetric = 'omzet' | 'leads' | 'deals' | 'pipelineValue';
export type LeadStatus = 'new' | 'contacted' | 'qualified' | 'converted' | 'lost';
export type DealStatus = 'open' | 'won' | 'lost';

export interface Person {
  id: string;
  name: string;
  division: Division;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  assigneeId: string;
  division: Division;
  priority: Priority;
  status: TaskStatus;
  blocked: boolean;
  blockedReason?: string;
  startDate?: string;
  dueDate?: string;
  completedAt?: string;
  category: string;
  createdAt: string;
  updatedAt: string;
}

export type TaskInput = Pick<Task, 'title' | 'division' | 'assigneeId'> &
  Partial<Pick<Task, 'description' | 'priority' | 'status' | 'blocked' | 'blockedReason' | 'startDate' | 'dueDate' | 'category'>> & {
    id?: string;
  };

export type TaskUpdate = Partial<Omit<TaskInput, 'id'>>;

export interface Lead {
  id: string;
  name: string;
  source: string;
  status: LeadStatus;
  createdAt: string;
  updatedAt: string;
}

export type LeadInput = Pick<Lead, 'name'> & Partial<Pick<Lead, 'source' | 'status' | 'createdAt'>> & { id?: string };
export type LeadUpdate = Partial<Omit<LeadInput, 'id'>>;

export interface Deal {
  id: string;
  title: string;
  customer: string;
  leadId?: string;
  amount: number;
  status: DealStatus;
  createdAt: string;
  updatedAt: string;
  closedAt?: string;
}

export type DealInput = Pick<Deal, 'title' | 'customer' | 'amount'> &
  Partial<Pick<Deal, 'leadId' | 'status' | 'createdAt' | 'closedAt'>> & { id?: string };
export type DealUpdate = Partial<Omit<DealInput, 'id'>>;

export interface AppData {
  tasks: Task[];
  people: Person[];
  leads: Lead[];
  deals: Deal[];
  updatedAt: string;
}

export interface TaskFilters {
  division?: string;
  assigneeId?: string;
  status?: TaskStatus;
}

export interface DashboardFilters extends TaskFilters {
  period: Period;
  trendMetric?: TrendMetric;
}

export interface TaskSummary {
  id: string;
  title: string;
  division: Division;
  assignee: string;
  status: TaskStatus;
  blocked: boolean;
  blockedReason?: string;
  priority: Priority;
  startDate?: string;
  dueDate?: string;
  completedAt?: string;
  category: string;
}

export interface DashboardSnapshot {
  period: Period;
  updatedAt: string;
  kpis: {
    activeTasks: number;
    overdueTasks: number;
    blockedTasks: number;
    completedThisWeek: number;
    omzet: number;
    leadsBaru: number;
    dealCustomer: number;
    pipelineValue: number;
    conversionRate: number | null;
  };
  trend: {
    metric: TrendMetric;
    points: Array<{ date: string; value: number }>;
  };
  pipeline: {
    stages: Array<{ key: DealStatus; label: string; count: number; value: number; percentage: number }>;
  };
  activities: TaskSummary[];
}
