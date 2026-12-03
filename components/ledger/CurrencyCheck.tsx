import React, { useState } from 'react';
import type { Expense, ExchangeRate } from '../../domain/expenses';
import { applyCurrencyFixes, reversedRates, type CurrencyFix } from '../../domain/currencyCheck';
import { dayLabel, money } from './format';

/** Lets earlier entries pick up the rates recorded now: fix their currency in one go, or turn a reversed rate around. */
export default function CurrencyCheck({ expenses, rates, trip, fixes, onExpensesChange, onRatesChange, onConfirm }: {
  expenses: Expense[];
  rates: ExchangeRate[];
  trip: { start: string; end: string };
  fixes: CurrencyFix[];
  onExpensesChange: (expenses: Expense[]) => void;
  onRatesChange: (rates: ExchangeRate[]) => void;
  onConfirm: (ids: string[]) => void;
}) {
  const [unchecked, setUnchecked] = useState<Set<string>>(new Set());
  const [notice, setNotice] = useState('');
  const reversed = reversedRates(expenses, rates);
  if (!fixes.length && !reversed.length) return notice ? <p role="status" className="ledger-notice">{notice}</p> : null;

  const chosen = fixes.filter(fix => !unchecked.has(fix.expense.id));
  const targets = [...new Set(chosen.map(fix => fix.to))];
  const homeTarget = fixes.find(fix => fix.reason === 'home')?.to;
  const apply = () => {
    onExpensesChange(applyCurrencyFixes(expenses, chosen.map(fix => ({ id: fix.expense.id, to: fix.to }))));
    const rest = fixes.filter(fix => unchecked.has(fix.expense.id)).map(fix => fix.expense.id);
    if (rest.length) onConfirm(rest);
    const missing = targets.filter(currency => !rates.some(rate => rate.base === currency && rate.target === 'TWD'));
    setNotice(`已把 ${chosen.length} 筆改成 ${targets.join('、')}${missing.length ? `。還沒有 ${missing.join('、')} 的匯率，請在下方「匯率估算」新增，所有同幣別支出會一起換算。` : '，已套用你記錄的匯率。'}`);
    setUnchecked(new Set());
  };

  return <section className="overview-card currency-check" aria-labelledby="currency-check-title">
    <h3 id="currency-check-title">有些支出的幣別可能記錯了</h3>
    {fixes.length > 0 && <>
      <p className="overview-sub">{homeTarget ? `這些支出記成新臺幣（TWD），但日期在旅程期間。舊版記帳表單預設是新臺幣，當地貨幣的金額可能被記成 TWD，所以套不到 ${homeTarget} 匯率。` : '這些支出的幣別不是標準三碼代號，所以套不到匯率。'}取消勾選真的用新臺幣付的。</p>
      <ul className="currency-fix-list">{fixes.map(fix => <li key={fix.expense.id}><label>
        <input type="checkbox" checked={!unchecked.has(fix.expense.id)} onChange={event => setUnchecked(previous => { const next = new Set(previous); if (event.target.checked) next.delete(fix.expense.id); else next.add(fix.expense.id); return next; })} />
        <span className="currency-fix-text"><span>{fix.expense.title}</span><small>{dayLabel(fix.expense.date, trip)}</small></span>
        <span className="currency-fix-amount">{money(fix.expense.currency, fix.expense.amount)}<small>改成 {fix.to}</small></span>
      </label></li>)}</ul>
      <div className="currency-fix-actions">
        <button type="button" className="wrapup-primary" disabled={!chosen.length} onClick={apply}>把勾選的 {chosen.length} 筆改成 {targets.join('、') || '當地貨幣'}</button>
        <button type="button" className="wrapup-secondary" onClick={() => { onConfirm(fixes.map(fix => fix.expense.id)); setNotice('好的，這些支出維持原本的幣別，不會再提醒。'); }}>都沒記錯，不用再提醒</button>
      </div>
    </>}
    {reversed.map(({ rate, fixed }) => <div key={`${rate.base}-${rate.target}`} className="currency-reversed">
      <p>你記的匯率是 1 TWD = {rate.rate} {rate.target}，帳本換算需要的是「1 {rate.target} = ? TWD」，所以 {rate.target} 支出還沒換算。</p>
      <button type="button" className="wrapup-primary" onClick={() => { onRatesChange([...rates, fixed]); setNotice(`已加上 1 ${fixed.base} = ${fixed.rate} TWD，所有 ${fixed.base} 支出都會用這個匯率換算。`); }}>加上 1 {fixed.base} = {fixed.rate} TWD</button>
    </div>)}
    {notice && <p role="status" className="ledger-notice">{notice}</p>}
  </section>;
}
