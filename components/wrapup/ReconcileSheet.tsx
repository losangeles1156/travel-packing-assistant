import React, { useEffect, useRef } from 'react';
import { estimateExchange, expenseCategoryLabels, expenseTotals, type Expense, type ExchangeRate } from '../../domain/expenses';
import { cardExpenses, toggleReconciled, type WrapUp } from '../../domain/wrapUp';
import { dayLabel, money, ntd } from '../ledger/format';

/** Card payments laid out in statement order so each one can be ticked against the bill. */
export default function ReconcileSheet({ expenses, rates, trip, wrapUp, onChange, onClose }: {
  expenses: Expense[];
  rates: ExchangeRate[];
  trip: { start: string; end: string };
  wrapUp: WrapUp;
  onChange: (next: WrapUp) => void;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => { const dialog = dialogRef.current; if (dialog && !dialog.open) dialog.showModal(); }, []);

  const cards = cardExpenses(expenses);
  const dates = [...new Set(cards.map(expense => expense.date))].sort((a, b) => !a ? 1 : !b ? -1 : a.localeCompare(b));
  const matched = cards.filter(expense => wrapUp.reconciled.includes(expense.id)).length;
  const all = cards.length > 0 && matched === cards.length;
  const twdOf = (expense: Expense) => {
    if (expense.currency === 'TWD') return '';
    const rate = rates.find(item => item.base === expense.currency && item.target === 'TWD');
    return rate ? `≈ ${ntd(estimateExchange(expense.amount, rate.rate))}` : '尚未換算';
  };

  return <dialog ref={dialogRef} className="expense-sheet reconcile-sheet" aria-labelledby="reconcile-title" onCancel={event => { event.preventDefault(); onClose(); }}>
    <div className="expense-sheet-body">
      <div className="sheet-handle" aria-hidden="true" />
      <div className="sheet-head">
        <div><h2 id="reconcile-title">信用卡對帳</h2><p>拿出帳單逐筆勾選。以原幣金額比對最準，台幣入帳金額會因匯率與手續費不同。</p></div>
        <button type="button" className="sheet-close" aria-label="關閉" onClick={onClose}>
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12" /><path d="M18 6L6 18" /></svg>
        </button>
      </div>
      <p className="reconcile-summary" role="status"><strong>已對上 {matched} / {cards.length} 筆</strong><span>{expenseTotals(cards).map(total => money(total.currency, total.amount)).join('、')}</span></p>
      {dates.map(date => <fieldset key={date || 'undated'} className="reconcile-day">
        <legend>{dayLabel(date, trip)}</legend>
        {cards.filter(expense => expense.date === date).map(expense => {
          const checked = wrapUp.reconciled.includes(expense.id);
          return <label key={expense.id} className="reconcile-row" data-checked={checked || undefined}>
            <input type="checkbox" checked={checked} onChange={event => onChange(toggleReconciled(wrapUp, expense.id, event.target.checked))} />
            <span className="reconcile-text"><span>{expense.title}</span><small>{expenseCategoryLabels[expense.category]}{expense.disruptionId ? '・航班變動' : ''}</small></span>
            <span className="reconcile-amount"><strong>{money(expense.currency, expense.amount)}</strong>{twdOf(expense) && <small>{twdOf(expense)}</small>}</span>
          </label>;
        })}
      </fieldset>)}
      <p className="reconcile-note">帳單上有、這裡沒有的消費，可能是漏記或盜刷。漏記的回帳本補上；不認得的請聯絡發卡銀行。</p>
      <div className="sheet-actions"><button type="button" className="sheet-save" onClick={onClose}>{all ? '全部對完了' : '先存起來，之後再對'}</button></div>
    </div>
  </dialog>;
}
