import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';

const load = path => ts.transpileModule(fs.readFileSync(new URL(path, import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const url = js => `data:text/javascript;base64,${Buffer.from(js).toString('base64')}`;
const expensesUrl = url(load('../domain/expenses.ts'));
const expensesMod = await import(expensesUrl);
const { suspectedCurrencyFixes, applyCurrencyFixes, invertRate, reversedRates, defaultEntryCurrency } = await import(url(load('../domain/currencyCheck.ts').replace('./expenses', expensesUrl)));

const trip = { start: '2026-11-28', end: '2026-12-02' };
const expense = (id, currency, date = '2026-11-29', amount = '1100') => ({ id, title: id, amount, currency, date, category: 'food', disruptionId: '', receipt: 'unknown', note: '' });
const rate = (base, target, value) => ({ base, target, rate: value, date: '2026-11-28', source: '測試' });

test('TWD entries dated inside a trip abroad and non-ISO spellings are flagged; entries outside the trip are left alone', () => {
  const expenses = [expense('ramen', 'TWD'), expense('taoyuan', 'TWD', '2026-11-27'), expense('undated', 'TWD', ''), expense('bus', 'YEN'), expense('gift', 'JPY')];
  const fixes = suspectedCurrencyFixes(expenses, trip, 'JPY');
  assert.deepEqual(fixes.map(fix => [fix.expense.id, fix.to, fix.reason]), [['ramen', 'JPY', 'home'], ['bus', 'JPY', 'alias']]);
  assert.deepEqual(suspectedCurrencyFixes(expenses, trip, 'JPY', new Set(['ramen'])).map(fix => fix.expense.id), ['bus']);
  assert.deepEqual(suspectedCurrencyFixes(expenses, trip, undefined).map(fix => fix.expense.id), ['bus']);
});

test('fixing currencies lets every earlier entry use the recorded rate', () => {
  const expenses = [expense('ramen', 'TWD'), expense('gift', 'JPY', '2026-11-30', '4800')];
  const rates = [rate('JPY', 'TWD', '0.21')];
  assert.equal(expensesMod.sumInTwd(expenses, rates).twd, '2108.00');
  const fixed = applyCurrencyFixes(expenses, [{ id: 'ramen', to: 'JPY' }]);
  assert.deepEqual(fixed.map(item => item.currency), ['JPY', 'JPY']);
  assert.equal(fixed[1], expenses[1]);
  assert.equal(expensesMod.sumInTwd(fixed, rates).twd, '1239.00');
});

test('a rate written as 1 TWD = x JPY is offered the right way round, only while JPY still lacks a rate', () => {
  assert.equal(invertRate('4.8'), '0.20833333');
  assert.equal(invertRate('0'), null);
  const expenses = [expense('gift', 'JPY')];
  const [suggestion] = reversedRates(expenses, [rate('TWD', 'JPY', '4.8')]);
  assert.deepEqual([suggestion.fixed.base, suggestion.fixed.target, suggestion.fixed.rate], ['JPY', 'TWD', '0.20833333']);
  assert.ok(expensesMod.isExchangeRate(suggestion.fixed));
  assert.equal(reversedRates(expenses, [rate('TWD', 'JPY', '4.8'), rate('JPY', 'TWD', '0.21')]).length, 0);
  assert.equal(reversedRates([expense('x', 'KRW')], [rate('TWD', 'JPY', '4.8')]).length, 0);
});

test('new entries default to the trip\'s foreign currency rather than TWD', () => {
  assert.equal(defaultEntryCurrency([], 'JP'), 'JPY');
  assert.equal(defaultEntryCurrency([expense('a', 'TWD'), expense('b', 'TWD'), expense('c', 'JPY')], 'JP'), 'JPY');
  assert.equal(defaultEntryCurrency([expense('a', 'JPY'), expense('b', 'JPY'), expense('c', 'USD')], 'JP'), 'JPY');
  assert.equal(defaultEntryCurrency([expense('a', 'TWD')], 'XX'), 'TWD');
});
