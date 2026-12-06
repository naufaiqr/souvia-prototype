import { DIVISIONS, PRIORITIES, TASK_STATUSES } from './types.ts';
import type { DealStatus, LeadStatus } from './types.ts';

export { DIVISIONS, PRIORITIES, TASK_STATUSES };
export const LEAD_STATUSES: LeadStatus[] = ['new', 'contacted', 'qualified', 'converted', 'lost'];
export const DEAL_STATUSES: DealStatus[] = ['open', 'won', 'lost'];
