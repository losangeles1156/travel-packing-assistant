import React from 'react';
import { categoryTotalsInTwd, expenseCategoryLabels, paymentLabels, paymentTotalsInTwd, sumInTwd, tripDay, tripLength, type Expense, type ExchangeRate } from '../domain/expenses';

const ntd = (amount: string | number) => `NT$${Math.round(Number(amount)).toLocaleString('zh-TW')}`;
const money = (amount: string) => Number(amount).toLocaleString('zh-TW', { maximumFractionDigits: 2 });
type Row = { key: string; count: number; twd: string | null; unconverted: unknown[] };

function BarList({ label, rows, names, total }: { label: string; rows: Row[]; names: Record<string, string>; total: string | null }) {
  const sorted = [...rows].sort((a, b) => Number(b.twd ?? -1) - Number(a.twd ?? -1));
  const largest = Math.max(0, ...sorted.map(row => Number(row.twd ?? 0)));
  return <ul className="category-bars" aria-label={label}>
    {sorted.map(row => {
      const value = Number(row.twd ?? 0);
      const share = total && Number(total) > 0 ? Math.round(value / Number(total) * 100) : 0;
      return <li key={row.key}>
        <span className="category-name">{names[row.key]}</span>
        <span className="category-bar-area" aria-hidden="true">{row.twd !== null && value > 0 && <span className="category-bar" style={{ width: `${Math.max(2, value / largest * 100)}%` }} />}</span>
        <span className="category-amount">{row.twd === null ? '尚未換算' : `${ntd(row.twd)}・${share}%`}<small>{row.count} 筆{row.unconverted.length ? '，部分未換算' : ''}</small></span>
      </li>;
    })}
  </ul>;
}

export default function ExpenseSummary({ expenses, rates, trip, today }: { expenses: Expense[]; rates: ExchangeRate[]; trip: { start: string; end: string }; today: string }) {
  const total = sumInTwd(expenses, rates);
  const length = tripLength(trip), day = tripDay(today, trip);
  const payments = paymentTotalsInTwd(expenses, rates);

  return <section className="expense-summary" aria-labelledby="expense-summary-title">
    <h3 id="expense-summary-title">這趟旅程的花費</h3>
    <p className="expense-summary-total"><strong>{total.twd === null ? '尚未換算' : `約 ${ntd(total.twd)}`}</strong>
      <span>{expenses.length} 筆{length ? `・${day ? `第 ${day} 天，` : ''}共 ${length} 天` : ''}</span></p>
    {total.unconverted.length > 0 && <p className="expense-summary-note">另有 {total.unconverted.map(item => `${item.currency} ${money(item.amount)}`).join('、')} 還沒有換成 TWD 的匯率，未計入。可在下方「匯率估算」新增。</p>}
    <h4 className="expense-summary-subtitle">依類別</h4>
    <BarList label="各類別花費" rows={categoryTotalsInTwd(expenses, rates)} names={expenseCategoryLabels} total={total.twd} />
    {payments.some(row => row.key !== 'unknown') && <>
      <h4 className="expense-summary-subtitle">依付款方式</h4>
      <BarList label="各付款方式花費" rows={payments} names={paymentLabels} total={total.twd} />
    </>}
    <p className="expense-summary-note">依你記錄的支出與匯率估算，僅供參考。</p>
  </section>;
}
