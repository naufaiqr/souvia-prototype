import type {
  AppData,
  DashboardFilters,
  DashboardSnapshot,
  Deal,
  DealInput,
  DealUpdate,
  Lead,
  LeadInput,
  LeadUpdate,
  Task,
  TaskFilters,
  TaskInput,
  TaskStatus,
  TaskSummary,
  TaskUpdate,
  TrendMetric,
} from './types.ts';
import { DEAL_STATUSES, DIVISIONS, LEAD_STATUSES, PRIORITIES, TASK_STATUSES } from './validation.ts';

export * from './types.ts';
export { DataStorageError, STORAGE_KEY, STORAGE_VERSION, loadData, resetData, saveData } from './storage.ts';
export { createSeedData } from './seed.ts';

export type ValidationFields = Record<string, string>;

export class DataValidationError extends Error {
  readonly fields: ValidationFields;

  constructor(fields: ValidationFields, message = 'Periksa kembali data yang dimasukkan.') {
    super(message);
    this.name = 'DataValidationError';
    this.fields = fields;
  }
}

export class DataNotFoundError extends Error {
  constructor(entity: string, id: string) {
    super(`${entity} dengan ID ${id} tidak ditemukan.`);
    this.name = 'DataNotFoundError';
  }
}

function isoNow(now: Date): string {
  return now.toISOString();
}

function makeId(prefix: string): string {
  return `${prefix}-${globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`}`;
}

function withChange(data: AppData, change: Partial<AppData>, now: Date): AppData {
  return { ...data, ...change, updatedAt: isoNow(now) };
}

function requireTask(data: AppData, id: string): Task {
  const task = data.tasks.find((item) => item.id === id);
  if (!task) throw new DataNotFoundError('Tugas', id);
  return task;
}

function validDateOnly(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

function validTimestamp(value: string): boolean {
  return value.trim() !== '' && Number.isFinite(Date.parse(value));
}

function validateTask(data: AppData, input: TaskInput, existing?: Task): TaskInput & Required<Pick<TaskInput, 'title' | 'division' | 'assigneeId'>> {
  const merged = { ...existing, ...input } as TaskInput;
  const fields: ValidationFields = {};
  const title = merged.title.trim();
  if (!title) fields.title = 'Judul tugas wajib diisi.';
  if (!merged.assigneeId || !data.people.some((person) => person.id === merged.assigneeId)) fields.assigneeId = 'Pilih penanggung jawab yang tersedia.';
  if (!DIVISIONS.includes(merged.division)) fields.division = 'Pilih divisi yang tersedia.';
  if (merged.priority !== undefined && !PRIORITIES.includes(merged.priority)) fields.priority = 'Prioritas tidak dikenal.';
  if (merged.status !== undefined && !TASK_STATUSES.includes(merged.status)) fields.status = 'Status tidak dikenal.';
  for (const field of ['startDate', 'dueDate'] as const) {
    if (merged[field] && !validDateOnly(merged[field])) fields[field] = 'Gunakan tanggal yang valid (YYYY-MM-DD).';
  }
  if (merged.blocked && !merged.blockedReason?.trim()) fields.blockedReason = 'Alasan terhambat wajib diisi.';
  if (Object.keys(fields).length) throw new DataValidationError(fields);
  return { ...merged, title, division: merged.division, assigneeId: merged.assigneeId };
}

function requireLead(data: AppData, id: string): Lead {
  const lead = data.leads.find((item) => item.id === id);
  if (!lead) throw new DataNotFoundError('Lead', id);
  return lead;
}

function validateLead(input: LeadInput, existing?: Lead): LeadInput & Pick<Lead, 'name'> {
  const merged = { ...existing, ...input } as LeadInput;
  const fields: ValidationFields = {};
  const name = merged.name.trim();
  if (!name) fields.name = 'Nama lead wajib diisi.';
  if (merged.status !== undefined && !LEAD_STATUSES.includes(merged.status)) fields.status = 'Status lead tidak dikenal.';
  if (merged.createdAt && !validTimestamp(merged.createdAt)) fields.createdAt = 'Tanggal lead tidak valid.';
  if (Object.keys(fields).length) throw new DataValidationError(fields);
  return { ...merged, name };
}

function requireDeal(data: AppData, id: string): Deal {
  const deal = data.deals.find((item) => item.id === id);
  if (!deal) throw new DataNotFoundError('Deal', id);
  return deal;
}

function validateDeal(data: AppData, input: DealInput, existing?: Deal): DealInput & Pick<Deal, 'title' | 'customer' | 'amount'> {
  const merged = { ...existing, ...input } as DealInput;
  const fields: ValidationFields = {};
  const title = merged.title.trim();
  const customer = merged.customer.trim();
  if (!title) fields.title = 'Judul deal wajib diisi.';
  if (!customer) fields.customer = 'Nama pelanggan wajib diisi.';
  if (!Number.isFinite(merged.amount) || merged.amount < 0) fields.amount = 'Nilai deal harus berupa angka nol atau lebih.';
  if (merged.status !== undefined && !DEAL_STATUSES.includes(merged.status)) fields.status = 'Status deal tidak dikenal.';
  if (merged.leadId && !data.leads.some((lead) => lead.id === merged.leadId)) fields.leadId = 'Lead terkait tidak ditemukan.';
  if (merged.createdAt && !validTimestamp(merged.createdAt)) fields.createdAt = 'Tanggal deal tidak valid.';
  if (merged.closedAt && !validTimestamp(merged.closedAt)) fields.closedAt = 'Tanggal penutupan tidak valid.';
  if (Object.keys(fields).length) throw new DataValidationError(fields);
  return { ...merged, title, customer, amount: merged.amount };
}

export function createTask(data: AppData, input: TaskInput, now = new Date()): AppData {
  const valid = validateTask(data, input);
  const status = valid.status ?? 'Backlog';
  const createdAt = isoNow(now);
  const task: Task = {
    id: valid.id ?? makeId('task'),
    title: valid.title,
    description: valid.description?.trim() ?? '',
    assigneeId: valid.assigneeId,
    division: valid.division,
    priority: valid.priority ?? 'Normal',
    status,
    blocked: valid.blocked ?? false,
    ...(valid.blockedReason?.trim() ? { blockedReason: valid.blockedReason.trim() } : {}),
    ...(valid.startDate ? { startDate: valid.startDate } : {}),
    ...(valid.dueDate ? { dueDate: valid.dueDate } : {}),
    ...(status === 'Selesai' ? { completedAt: createdAt } : {}),
    category: valid.category?.trim() || valid.division,
    createdAt,
    updatedAt: createdAt,
  };
  return withChange(data, { tasks: [...data.tasks, task] }, now);
}

export function updateTask(data: AppData, id: string, changes: TaskUpdate, now = new Date()): AppData {
  const current = requireTask(data, id);
  const valid = validateTask(data, changes as TaskInput, current);
  const completedAt = valid.status === 'Selesai'
    ? (current.status === 'Selesai' ? current.completedAt : isoNow(now))
    : undefined;
  const updated: Task = {
    ...current,
    ...valid,
    title: valid.title,
    description: valid.description?.trim() ?? '',
    blocked: valid.blocked ?? false,
    ...(valid.blocked && valid.blockedReason?.trim() ? { blockedReason: valid.blockedReason.trim() } : { blockedReason: undefined }),
    ...(valid.startDate ? { startDate: valid.startDate } : { startDate: undefined }),
    ...(valid.dueDate ? { dueDate: valid.dueDate } : { dueDate: undefined }),
    ...(completedAt ? { completedAt } : { completedAt: undefined }),
    category: valid.category?.trim() || valid.division,
    updatedAt: isoNow(now),
  };
  return withChange(data, { tasks: data.tasks.map((task) => task.id === id ? updated : task) }, now);
}

export function deleteTask(data: AppData, id: string, now = new Date()): AppData {
  requireTask(data, id);
  return withChange(data, { tasks: data.tasks.filter((task) => task.id !== id) }, now);
}

export function moveTask(data: AppData, id: string, status: TaskStatus, now = new Date()): AppData {
  return updateTask(data, id, { status }, now);
}

export function setTaskBlocked(data: AppData, id: string, blocked: boolean, reason = '', now = new Date()): AppData {
  return updateTask(data, id, { blocked, blockedReason: blocked ? reason : undefined }, now);
}

export function createLead(data: AppData, input: LeadInput, now = new Date()): AppData {
  const valid = validateLead(input);
  const createdAt = valid.createdAt ?? isoNow(now);
  const lead: Lead = {
    id: valid.id ?? makeId('lead'),
    name: valid.name,
    source: valid.source?.trim() || 'Lainnya',
    status: valid.status ?? 'new',
    createdAt,
    updatedAt: isoNow(now),
  };
  return withChange(data, { leads: [...data.leads, lead] }, now);
}

export function updateLead(data: AppData, id: string, changes: LeadUpdate, now = new Date()): AppData {
  const current = requireLead(data, id);
  const valid = validateLead(changes as LeadInput, current);
  const updated: Lead = { ...current, ...valid, name: valid.name, source: valid.source?.trim() || 'Lainnya', updatedAt: isoNow(now) };
  return withChange(data, { leads: data.leads.map((lead) => lead.id === id ? updated : lead) }, now);
}

export function deleteLead(data: AppData, id: string, now = new Date()): AppData {
  requireLead(data, id);
  return withChange(data, {
    leads: data.leads.filter((lead) => lead.id !== id),
    deals: data.deals.map((deal) => deal.leadId === id ? { ...deal, leadId: undefined, updatedAt: isoNow(now) } : deal),
  }, now);
}

export function createDeal(data: AppData, input: DealInput, now = new Date()): AppData {
  const valid = validateDeal(data, input);
  const status = valid.status ?? 'open';
  const createdAt = valid.createdAt ?? isoNow(now);
  const closedAt = status === 'open' ? undefined : (valid.closedAt ?? isoNow(now));
  const deal: Deal = {
    id: valid.id ?? makeId('deal'),
    title: valid.title,
    customer: valid.customer,
    amount: valid.amount,
    status,
    ...(valid.leadId ? { leadId: valid.leadId } : {}),
    createdAt,
    updatedAt: isoNow(now),
    ...(closedAt ? { closedAt } : {}),
  };
  return withChange(data, { deals: [...data.deals, deal] }, now);
}

export function updateDeal(data: AppData, id: string, changes: DealUpdate, now = new Date()): AppData {
  const current = requireDeal(data, id);
  const valid = validateDeal(data, changes as DealInput, current);
  const status = valid.status ?? current.status;
  const closedAt = status === 'open' ? undefined : (valid.closedAt ?? (current.status === 'open' ? isoNow(now) : current.closedAt ?? isoNow(now)));
  const updated: Deal = {
    ...current,
    ...valid,
    title: valid.title,
    customer: valid.customer,
    amount: valid.amount,
    status,
    updatedAt: isoNow(now),
    ...(valid.leadId ? { leadId: valid.leadId } : { leadId: undefined }),
    ...(closedAt ? { closedAt } : { closedAt: undefined }),
  };
  return withChange(data, { deals: data.deals.map((deal) => deal.id === id ? updated : deal) }, now);
}

export function deleteDeal(data: AppData, id: string, now = new Date()): AppData {
  requireDeal(data, id);
  return withChange(data, { deals: data.deals.filter((deal) => deal.id !== id) }, now);
}

export function filterTasks(tasks: Task[], filters: TaskFilters = {}): Task[] {
  return tasks.filter((task) =>
    (!filters.division || task.division === filters.division) &&
    (!filters.assigneeId || task.assigneeId === filters.assigneeId) &&
    (!filters.status || task.status === filters.status),
  );
}

function dateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function parseDate(value?: string): Date | undefined {
  if (!value) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split('-').map(Number);
    return new Date(year, month - 1, day);
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function shiftDay(date: Date, offset: number): Date {
  const shifted = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  shifted.setDate(shifted.getDate() + offset);
  return shifted;
}

function periodBounds(period: DashboardFilters['period'], data: AppData, now: Date): { start: Date; end: Date } {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const endOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59, 999);
  if (period === 'today') return { start: today, end: endOfToday };
  if (period === 'last_7_days') return { start: shiftDay(today, -6), end: endOfToday };
  if (period === 'this_month') return { start: new Date(today.getFullYear(), today.getMonth(), 1), end: endOfToday };
  const eventDates = [
    ...data.leads.map((lead) => parseDate(lead.createdAt)),
    ...data.deals.map((deal) => parseDate(deal.status === 'open' ? deal.createdAt : deal.closedAt ?? deal.createdAt)),
  ].filter((date): date is Date => date !== undefined);
  const earliest = eventDates.reduce((min, date) => date < min ? date : min, today);
  return { start: earliest, end: endOfToday };
}

function inRange(value: string | undefined, start: Date, end: Date): boolean {
  const date = parseDate(value);
  return Boolean(date && date >= start && date <= end);
}

function mondayOf(date: Date): Date {
  const daysSinceMonday = (date.getDay() + 6) % 7;
  return shiftDay(date, -daysSinceMonday);
}

function activity(task: Task, people: AppData['people'][number][]): TaskSummary {
  return {
    id: task.id,
    title: task.title,
    division: task.division,
    assignee: people.find((person) => person.id === task.assigneeId)?.name ?? task.assigneeId,
    status: task.status,
    blocked: task.blocked,
    ...(task.blockedReason ? { blockedReason: task.blockedReason } : {}),
    priority: task.priority,
    ...(task.startDate ? { startDate: task.startDate } : {}),
    ...(task.dueDate ? { dueDate: task.dueDate } : {}),
    ...(task.completedAt ? { completedAt: task.completedAt } : {}),
    category: task.category,
  };
}

function dealEventDate(deal: Deal): string {
  return deal.status === 'open' ? deal.createdAt : deal.closedAt ?? deal.createdAt;
}

function trendPoints(data: AppData, metric: TrendMetric, start: Date, end: Date): Array<{ date: string; value: number }> {
  const points: Array<{ date: string; value: number }> = [];
  const totals = new Map<string, number>();
  const add = (dateValue: string, value: number) => {
    if (!inRange(dateValue, start, end)) return;
    const key = dateKey(parseDate(dateValue)!);
    totals.set(key, (totals.get(key) ?? 0) + value);
  };
  if (metric === 'leads') data.leads.forEach((lead) => add(lead.createdAt, 1));
  if (metric === 'deals') data.deals.filter((deal) => deal.status === 'won').forEach((deal) => add(deal.closedAt ?? deal.createdAt, 1));
  if (metric === 'omzet') data.deals.filter((deal) => deal.status === 'won').forEach((deal) => add(deal.closedAt ?? deal.createdAt, deal.amount));
  if (metric === 'pipelineValue') data.deals.filter((deal) => deal.status === 'open').forEach((deal) => add(deal.createdAt, deal.amount));
  for (let date = new Date(start.getFullYear(), start.getMonth(), start.getDate()); date <= end; date = shiftDay(date, 1)) {
    const key = dateKey(date);
    points.push({ date: key, value: totals.get(key) ?? 0 });
  }
  return points;
}

export function getDashboardSnapshot(data: AppData, filters: DashboardFilters, now = new Date()): DashboardSnapshot {
  const tasks = filterTasks(data.tasks, filters).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const active = tasks.filter((task) => task.status !== 'Selesai');
  const todayKey = dateKey(now);
  const weekStart = mondayOf(now);
  const nextWeek = shiftDay(weekStart, 7);
  const { start, end } = periodBounds(filters.period, data, now);
  const leads = data.leads.filter((lead) => inRange(lead.createdAt, start, end));
  const deals = data.deals.filter((deal) => inRange(dealEventDate(deal), start, end));
  const wonDeals = deals.filter((deal) => deal.status === 'won');
  const pipelineDeals = deals.filter((deal) => deal.status === 'open');
  const metric = filters.trendMetric ?? 'omzet';
  const stageLabels = { open: 'Dalam Proses', won: 'Deal Menang', lost: 'Tidak Menang' } as const;
  const pipelineDealsAll = deals;
  const pipelineCount = pipelineDealsAll.length;

  return {
    period: filters.period,
    updatedAt: data.updatedAt,
    kpis: {
      activeTasks: active.length,
      overdueTasks: active.filter((task) => task.dueDate !== undefined && task.dueDate < todayKey).length,
      blockedTasks: active.filter((task) => task.blocked).length,
      completedThisWeek: tasks.filter((task) => {
        const completed = parseDate(task.completedAt);
        return task.status === 'Selesai' && completed !== undefined && completed >= weekStart && completed < nextWeek;
      }).length,
      omzet: wonDeals.reduce((sum, deal) => sum + deal.amount, 0),
      leadsBaru: leads.length,
      dealCustomer: wonDeals.length,
      pipelineValue: pipelineDeals.reduce((sum, deal) => sum + deal.amount, 0),
      conversionRate: leads.length === 0 ? null : wonDeals.length / leads.length,
    },
    trend: { metric, points: trendPoints(data, metric, start, end) },
    pipeline: {
      stages: (['open', 'won', 'lost'] as const).map((status) => {
        const matching = pipelineDealsAll.filter((deal) => deal.status === status);
        return {
          key: status,
          label: stageLabels[status],
          count: matching.length,
          value: matching.reduce((sum, deal) => sum + deal.amount, 0),
          percentage: pipelineCount === 0 ? 0 : Math.round((matching.length / pipelineCount) * 100),
        };
      }),
    },
    activities: tasks.map((task) => activity(task, data.people)),
  };
}
