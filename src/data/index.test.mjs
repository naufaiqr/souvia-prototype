import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  DataStorageError,
  createSeedData,
  createDeal,
  createLead,
  createTask,
  deleteDeal,
  deleteLead,
  deleteTask,
  filterTasks,
  getDashboardSnapshot,
  loadData,
  moveTask,
  resetData,
  saveData,
  setTaskBlocked,
  updateDeal,
  updateLead,
  updateTask,
} from './index.ts';

const fixedNow = new Date('2026-12-06T10:00:00.000Z');

test('seed provides 25 tasks and 10 fictional people', () => {
  const data = resetData(undefined, fixedNow);
  assert.equal(data.tasks.length, 25);
  assert.equal(data.people.length, 10);
});

test('task validation rejects blank titles and missing assignees', () => {
  const data = resetData(undefined, fixedNow);
  assert.throws(() => createTask(data, { title: '  ', division: 'Sales', assigneeId: 'person-01' }, fixedNow));
  assert.throws(() => createTask(data, { title: 'Valid', division: 'Sales', assigneeId: 'missing' }, fixedNow));
});

test('task transitions set and clear completion time', () => {
  const data = resetData(undefined, fixedNow);
  const done = moveTask(data, 'task-01', 'Selesai', fixedNow);
  assert.equal(done.tasks.find((task) => task.id === 'task-01')?.completedAt, fixedNow.toISOString());
  const reopened = moveTask(done, 'task-01', 'Dikerjakan', fixedNow);
  assert.equal(reopened.tasks.find((task) => task.id === 'task-01')?.completedAt, undefined);
});

test('blocked tasks require a reason and retain their workflow status', () => {
  const data = resetData(undefined, fixedNow);
  assert.throws(() => setTaskBlocked(data, 'task-01', true, '  ', fixedNow));
  const blocked = setTaskBlocked(data, 'task-01', true, 'Menunggu bahan', fixedNow);
  const task = blocked.tasks.find((item) => item.id === 'task-01');
  assert.equal(task?.blocked, true);
  assert.equal(task?.blockedReason, 'Menunggu bahan');
  assert.equal(task?.status, data.tasks[0].status);
});

test('task filters match division and assignee together', () => {
  const data = resetData(undefined, fixedNow);
  const expected = data.tasks.filter((task) => task.division === 'Sales' && task.assigneeId === 'person-01');
  assert.deepEqual(filterTasks(data.tasks, { division: 'Sales', assigneeId: 'person-01' }), expected);
});

test('business CRUD changes period KPIs immediately from returned data', () => {
  const data = resetData(undefined, fixedNow);
  const before = getDashboardSnapshot(data, { period: 'today' }, fixedNow);
  const withLead = createLead(data, { name: 'Lead Uji', source: 'Referral', status: 'new', createdAt: '2026-12-06T09:00:00.000Z' }, fixedNow);
  const withDeal = createDeal(withLead, { title: 'Deal Uji', customer: 'Pelanggan Uji', amount: 1250000, status: 'won', createdAt: '2026-12-06T09:00:00.000Z', closedAt: '2026-12-06T09:30:00.000Z' }, fixedNow);
  const snapshot = getDashboardSnapshot(withDeal, { period: 'today' }, fixedNow);
  assert.equal(snapshot.kpis.leadsBaru, before.kpis.leadsBaru + 1);
  assert.equal(snapshot.kpis.dealCustomer, before.kpis.dealCustomer + 1);
  assert.equal(snapshot.kpis.omzet, before.kpis.omzet + 1250000);
});

test('storage writes a versioned envelope and reset restores the seed', () => {
  const values = new Map();
  const storage = { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  const data = resetData(undefined, fixedNow);
  saveData(data, storage);
  const envelope = JSON.parse(values.values().next().value);
  assert.equal(envelope.version, 1);
  assert.equal(loadData(storage).tasks.length, 25);
  assert.equal(resetData(storage, fixedNow).tasks.length, 25);
});

test('business edits and deletion update revenue, pipeline, and lead counts', () => {
  const data = createSeedData(fixedNow);
  const baseline = getDashboardSnapshot(data, { period: 'today' }, fixedNow);
  const withLead = createLead(data, { id: 'lead-test', name: 'Lead Uji', createdAt: fixedNow.toISOString() }, fixedNow);
  const withDeal = createDeal(withLead, { id: 'deal-test', title: 'Deal Uji', customer: 'Pelanggan Uji', leadId: 'lead-test', amount: 2500000, status: 'won', createdAt: fixedNow.toISOString(), closedAt: fixedNow.toISOString() }, fixedNow);
  const reopened = updateDeal(withDeal, 'deal-test', { status: 'open', amount: 3000000 }, fixedNow);
  const current = getDashboardSnapshot(reopened, { period: 'today' }, fixedNow);
  assert.equal(current.kpis.leadsBaru, baseline.kpis.leadsBaru + 1);
  assert.equal(current.kpis.dealCustomer, baseline.kpis.dealCustomer);
  assert.equal(current.kpis.pipelineValue, baseline.kpis.pipelineValue + 3000000);
  const renamedLead = updateLead(reopened, 'lead-test', { name: 'Lead Uji Diperbarui' }, fixedNow);
  const withoutLead = deleteLead(renamedLead, 'lead-test', fixedNow);
  assert.equal(withoutLead.deals.find((deal) => deal.id === 'deal-test')?.leadId, undefined);
  assert.equal(deleteDeal(withoutLead, 'deal-test', fixedNow).deals.length, data.deals.length);
});

test('storage errors are reported and malformed data is not silently replaced', () => {
  const malformed = { getItem: () => '{broken', setItem: () => {} };
  const failingWrite = { getItem: () => null, setItem: () => { throw new Error('quota'); } };
  assert.throws(() => loadData(malformed), DataStorageError);
  assert.throws(() => saveData(createSeedData(fixedNow), failingWrite), DataStorageError);
});

test('conversion rate is null when the selected period has no new leads', () => {
  const seed = createSeedData(fixedNow);
  const emptyBusinessData = { ...seed, leads: [], deals: [] };
  assert.equal(getDashboardSnapshot(emptyBusinessData, { period: 'today' }, fixedNow).kpis.conversionRate, null);
});

test('task updates and deletes return new data without changing the old value', () => {
  const data = resetData(undefined, fixedNow);
  const oldTitle = data.tasks.find((task) => task.id === 'task-01')?.title;
  const edited = updateTask(data, 'task-01', { title: 'Judul baru' }, fixedNow);
  assert.equal(data.tasks.find((task) => task.id === 'task-01')?.title, oldTitle);
  assert.equal(edited.tasks.find((task) => task.id === 'task-01')?.title, 'Judul baru');
  assert.equal(deleteTask(edited, 'task-01', fixedNow).tasks.length, 24);
});
