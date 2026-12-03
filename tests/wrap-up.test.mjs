import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';

const load = path => ts.transpileModule(fs.readFileSync(new URL(path, import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const url = js => `data:text/javascript;base64,${Buffer.from(js).toString('base64')}`;
const expensesUrl = url(load('../domain/expenses.ts'));
const { tripPhase, wrapUpStatus, isWrapUp, toggleReconciled, emptyWrapUp } = await import(url(load('../domain/wrapUp.ts').replace('./expenses', expensesUrl)));

const trip = { start: '2026-11-28', end: '2026-12-02' };
const expense = (id, extra = {}) => ({ id, title: id, amount: '1000', currency: 'JPY', date: '2026-11-29', category: 'food', disruptionId: '', receipt: 'unknown', note: '', ...extra });
const rate = { base: 'JPY', target: 'TWD', rate: '0.21', date: '2026-11-28', source: '測試' };
const item = (id, intent) => ({ id, title: id, intent, destination: 'TW', ingredients: '', origin: '', quantity: '', category: 'unknown' });
const disruption = { id: 'd1', flightId: 'f1', type: 'delay', original: { title: '回程', flightNumber: '', from: '', to: '', startDate: '', startTime: '', startZone: '', endDate: '', endTime: '', endZone: '' }, newDate: '', newTime: '', newZone: '', source: '航空公司', note: '', confirmedAt: '2026-11-30T00:00:00Z' };

test('trip phase follows the local date: before, during, return day, after', () => {
  assert.equal(tripPhase('2026-11-27', trip), 'before');
  assert.equal(tripPhase('2026-11-28', trip), 'during');
  assert.equal(tripPhase('2026-12-01', trip), 'during');
  assert.equal(tripPhase('2026-12-02', trip), 'return_day');
  assert.equal(tripPhase('2026-12-03', trip), 'after');
  assert.equal(tripPhase('2026-12-03', { start: '', end: '' }), 'unknown');
  assert.equal(tripPhase('2026-12-03', { start: '2026-12-05', end: '2026-12-01' }), 'unknown');
});

test('a trip with nothing to wrap up counts every data step as done, leaving only the backup', () => {
  const status = wrapUpStatus({ expenses: [], items: [], rates: [], disruptions: [], wrapUp: emptyWrapUp() });
  assert.equal(status.done, 4);
  assert.equal(status.total, 5);
  assert.equal(status.backup.done, false);
  assert.equal(status.claim.applicable, false);
  assert.equal(status.reconcile.applicable, false);
});

test('missing rates, undecided items, a disruption and unmatched card payments stay open until handled', () => {
  const expenses = [expense('lunch', { payment: 'card' }), expense('taxi', { payment: 'card', category: 'transport', disruptionId: 'd1', receiptImage: 'x' }), expense('coffee', { payment: 'cash', currency: 'KRW' })];
  const input = { expenses, items: [item('草莓', 'undecided'), item('酒', 'carry')], rates: [], disruptions: [disruption], wrapUp: emptyWrapUp() };
  let status = wrapUpStatus(input);
  assert.deepEqual(status.rates.missing, [{ currency: 'JPY', count: 2 }, { currency: 'KRW', count: 1 }]);
  assert.equal(status.items.undecided, 1);
  assert.deepEqual([status.claim.related, status.claim.receipts], [1, 1]);
  assert.deepEqual([status.reconcile.total, status.reconcile.matched], [2, 0]);
  assert.deepEqual(status.reconcile.totals, [{ currency: 'JPY', amount: '2000.00' }]);
  assert.equal(status.done, 0);

  let wrapUp = toggleReconciled(toggleReconciled(emptyWrapUp(), 'lunch', true), 'taxi', true);
  status = wrapUpStatus({ ...input, rates: [rate, { ...rate, base: 'KRW', rate: '0.023' }], items: [item('草莓', 'carry')], wrapUp: { ...wrapUp, claimDone: true, backedUpAt: '2026-12-03T01:00:00Z' } });
  assert.equal(status.done, 5);
  wrapUp = toggleReconciled(wrapUp, 'lunch', false);
  assert.deepEqual(wrapUp.reconciled, ['taxi']);
});

test('reconciling counts only card payments that still exist, and can be closed by hand', () => {
  const expenses = [expense('lunch', { payment: 'card' })];
  const base = { expenses, items: [], rates: [rate], disruptions: [] };
  assert.equal(wrapUpStatus({ ...base, wrapUp: { reconciled: ['deleted'] } }).reconcile.matched, 0);
  assert.equal(wrapUpStatus({ ...base, wrapUp: { reconciled: [], reconcileDone: true } }).reconcile.done, true);
});

test('wrap-up marks are validated strictly', () => {
  assert.equal(isWrapUp({ reconciled: [] }), true);
  assert.equal(isWrapUp({ reconciled: ['a'], reconcileDone: true, claimDone: false, backedUpAt: '2026-12-03T01:00:00Z' }), true);
  for (const bad of [null, [], {}, { reconciled: [1] }, { reconciled: [''] }, { reconciled: ['a', 'a'] }, { reconciled: [], claimDone: 'yes' }, { reconciled: [], backedUpAt: 'later' }, { reconciled: [], other: 1 }]) assert.equal(isWrapUp(bad), false);
});
