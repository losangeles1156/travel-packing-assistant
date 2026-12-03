import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';

const load = path => ts.transpileModule(fs.readFileSync(new URL(path, import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const url = js => `data:text/javascript;base64,${Buffer.from(js).toString('base64')}`;
const expensesUrl = url(load('../domain/expenses.ts'));
const returnUrl = url(load('../domain/returnItems.ts'));
const wrapUrl = url(load('../domain/wrapUp.ts').replace('./expenses', expensesUrl));
const { buildCheckpoints, relativeDay, checkCounts } = await import(url(load('../domain/checkpoints.ts').replace('./expenses', expensesUrl).replace('./returnItems', returnUrl).replace('./wrapUp', wrapUrl)));

const trip = { start: '2026-11-28', end: '2026-12-02' };
const base = { trip, documents: [], disruptions: [], transportPlans: [], idChecked: false, expenses: [], items: [], rates: [], wrapUp: { reconciled: [] }, currencyIssues: 0 };
const item = (id, title, intent, extra = {}) => ({ id, title, intent, destination: 'TW', ingredients: '', origin: '', quantity: '', category: 'unknown', ...extra });
const expense = (id, extra = {}) => ({ id, title: id, amount: '4800', currency: 'JPY', date: '2026-11-30', category: 'shopping', disruptionId: '', receipt: 'unknown', note: '', ...extra });
const byId = list => Object.fromEntries(list.map(cp => [cp.id, cp]));

test('the current checkpoint follows the trip dates', () => {
  const current = today => buildCheckpoints({ ...base, today }).find(cp => cp.current).id;
  assert.equal(current('2026-11-20'), 'prep');
  assert.equal(current('2026-11-28'), 'airport');
  assert.equal(current('2026-12-01'), 'trip');
  assert.equal(current('2026-12-02'), 'customs');
  assert.equal(current('2026-12-03'), 'home');
  assert.equal(buildCheckpoints({ ...base, today: '2026-12-01', trip: { start: '', end: '' } }).find(cp => cp.current).id, 'prep');
});

test('earlier checkpoints are stamped as passed with their date once the trip moves on', () => {
  const cps = byId(buildCheckpoints({ ...base, today: '2026-12-01' }));
  assert.deepEqual(['prep', 'airport', 'arrival'].map(id => [cps[id].passed, cps[id].passedOn]), [[true, '2026-11-28'], [true, '2026-11-28'], [true, '2026-11-28']]);
  assert.equal(cps.trip.passed, false);
  assert.equal(cps.home.status, 'later');
  const departureDay = byId(buildCheckpoints({ ...base, today: '2026-11-28' }));
  assert.equal(departureDay.prep.passed, true);
  assert.equal(departureDay.airport.passed, false);
});

test('an undecided meat product is a customs risk with carry choices; carried meat stays a reminder', () => {
  const items = [item('m', '馬肉燻製禮盒', 'undecided'), item('s', '阿蘇草莓', 'carry'), item('c', '筆記本', 'undecided')];
  const customs = byId(buildCheckpoints({ ...base, today: '2026-12-01', items })).customs;
  assert.equal(customs.status, 'risk');
  const [meat, berry, notebook] = customs.items;
  assert.deepEqual([meat.status, meat.action.kind, meat.action.choices.map(c => c.intent)], ['risk', 'intent', ['carry', 'leave']]);
  assert.match(berry.line, /紅線/);
  assert.equal(berry.status, 'attention');
  assert.equal(notebook.status, 'attention');
  assert.deepEqual(checkCounts(customs.items), { risk: 1, attention: 2, ready: 0 });
});

test('shopping over the declaration threshold is a risk; unconverted shopping asks for a rate', () => {
  const rates = [{ base: 'JPY', target: 'TWD', rate: '0.21', date: '2026-11-28', source: '測試' }];
  const over = byId(buildCheckpoints({ ...base, today: '2026-12-01', expenses: [expense('bag', { amount: '200000' })], rates })).customs;
  assert.equal(over.items.at(-1).status, 'risk');
  assert.match(over.items.at(-1).line, /約 NT\$42,000/);
  const unconverted = byId(buildCheckpoints({ ...base, today: '2026-12-01', expenses: [expense('bag')] }));
  assert.equal(unconverted.customs.items.at(-1).status, 'attention');
  assert.match(unconverted.trip.items[1].line, /JPY 還沒有匯率/);
});

test('missing preparation data is attention, an incompatible eSIM or overweight bag is a risk', () => {
  const cps = byId(buildCheckpoints({ ...base, today: '2026-11-20', protection: { method: 'esim', compatibility: 'unsupported', insurer: '' }, weights: { carryActual: 8, carryLimit: 7, checkedActual: 20, checkedLimit: 23 } }));
  assert.equal(cps.prep.status, 'risk');
  assert.deepEqual(cps.prep.items.map(i => i.status), ['attention', 'risk', 'attention', 'risk', 'ready']);
  assert.match(cps.prep.sub, /證件與入境規定・行動上網 等 4 項/);
});

test('relative day labels', () => {
  assert.equal(relativeDay('2026-12-02', '2026-12-02'), '今天');
  assert.equal(relativeDay('2026-12-03', '2026-12-02'), '明天');
  assert.equal(relativeDay('2026-12-09', '2026-12-02'), '7 天後');
  assert.equal(relativeDay('2027-03-24', '2026-12-02'), '03.24');
});
