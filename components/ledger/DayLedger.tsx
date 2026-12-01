import React, { useMemo } from 'react';
import { expenseCategoryLabels, expenseTotals, mayCarryHome, paymentLabels, sumInTwd, tripDates, tripDay, type CrossBorderItem, type Expense, type ExchangeRate } from '../../domain/expenses';
import { expenseReturnCategories, prohibitedReturnCategories } from '../../domain/returnItems';
import { money, ntd, shortDate, weekday } from './format';

export const OTHER_DAY = 'other';
type Badge = { text: string; tone: 'warn' | 'ok' | 'pending' };

function badgeFor(expense: Expense, linked: CrossBorderItem[]): Badge | null {
  if (linked.some(item => item.intent === 'carry')) return { text: '要帶回', tone: 'ok' };
  if (linked.some(item => item.intent === 'undecided')) return { text: '待決定', tone: 'pending' };
  if (linked.length) return { text: '當地用掉', tone: 'ok' };
  if (mayCarryHome(expense) && expenseReturnCategories(expense).some(risk => prohibitedReturnCategories.has(risk.id))) return { text: '入境須申報', tone: 'warn' };
  return null;
}

function CategoryIcon({ category }: { category: Expense['category'] }) {
  const common = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
  if (category === 'shopping') return <svg {...common}><path d="M5 8h14l-1.2 12H6.2L5 8z" /><path d="M9 8a3 3 0 0 1 6 0" /></svg>;
  if (category === 'food') return <svg {...common}><path d="M4 12h16a8 8 0 0 1-16 0z" /><path d="M13 4l-2.5 7" /><path d="M18 5l-4 6" /></svg>;
  if (category === 'transport') return <svg {...common}><rect x="5" y="4" width="14" height="13" rx="2.5" /><path d="M5 11h14" /><path d="M8 20v-3" /><path d="M16 20v-3" /></svg>;
  if (category === 'lodging') return <svg {...common}><path d="M3 19V7" /><path d="M3 15h18v4" /><path d="M21 15v-3a3 3 0 0 0-3-3h-7v6" /><circle cx="7" cy="11.5" r="1.6" /></svg>;
  return <svg {...common}><path d="M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4z" /><path d="M14 8v2" /><path d="M14 14v2" /></svg>;
}

export default function DayLedger({ expenses, items, rates, trip, today, selected, onSelect, onEdit, alert }: {
  expenses: Expense[];
  items: CrossBorderItem[];
  rates: ExchangeRate[];
  trip: { start: string; end: string };
  today: string;
  selected: string;
  onSelect: (key: string) => void;
  onEdit: (expense: Expense) => void;
  alert?: React.ReactNode;
}) {
  const linked = useMemo(() => {
    const groups = new Map<string, CrossBorderItem[]>();
    for (const item of items) if (item.expenseId) groups.set(item.expenseId, [...(groups.get(item.expenseId) ?? []), item]);
    return groups;
  }, [items]);
  const outside = expenses.filter(expense => tripDay(expense.date, trip) === null);
  const tabs = [
    ...tripDates(trip).map((date, index) => {
      const count = expenses.filter(expense => expense.date === date).length;
      return { key: date, label: `D${index + 1}`, sub: shortDate(date), note: date === today ? '今天' : count ? `${count} 筆` : '—', isToday: date === today };
    }),
    ...(outside.length ? [{ key: OTHER_DAY, label: '其他', sub: '日期', note: `${outside.length} 筆`, isToday: false }] : []),
  ];
  const visible = [...(selected === OTHER_DAY ? outside : expenses.filter(expense => expense.date === selected))].reverse();
  const total = sumInTwd(visible, rates);
  const n = tripDay(selected, trip);
  const title = selected === OTHER_DAY ? '其他日期' : <>第 {n} 天<span className="day-page-date">{shortDate(selected)}（{weekday(selected)}）</span></>;
  const meta = visible.length ? `${expenseTotals(visible).map(item => money(item.currency, item.amount)).join('、')}・${visible.length} 筆` : selected === OTHER_DAY ? '沒有日期或不在旅程期間' : '還沒有記帳';

  return <section className="day-ledger" aria-label="每日帳本">
    <div className="day-tabs" role="group" aria-label="選擇旅程天數">
      {tabs.map(tab => <button type="button" key={tab.key} aria-pressed={tab.key === selected} onClick={() => onSelect(tab.key)}>
        <span className="day-tab-label">{tab.label}</span>
        <span className="day-tab-sub">{tab.sub}</span>
        <span className={tab.isToday ? 'day-tab-note day-tab-today' : 'day-tab-note'}>{tab.note}</span>
      </button>)}
    </div>
    <div className="day-page">
      <div className="day-page-head">
        <div><h3>{title}</h3><p>{meta}</p></div>
        <div className="day-page-total"><span>本日花費</span><strong>{visible.length ? (total.twd === null ? '尚未換算' : `約 ${ntd(total.twd)}`) : 'NT$0'}</strong></div>
      </div>
      {alert}
      {visible.length ? <ul className="day-entries">
        {visible.map(expense => {
          const badge = badgeFor(expense, linked.get(expense.id) ?? []);
          const twd = sumInTwd([expense], rates).twd;
          const payment = expense.payment && expense.payment !== 'unknown' ? `・${paymentLabels[expense.payment]}` : '';
          return <li key={expense.id}>
            <button type="button" className="entry-row" onClick={() => onEdit(expense)}>
              <span className="entry-icon"><CategoryIcon category={expense.category} /></span>
              <span className="entry-main">
                <span className="entry-title"><span className="sr-only">編輯 </span>{expense.title}</span>
                <span className="entry-meta">{expenseCategoryLabels[expense.category]}{payment}
                  {badge && <span className={`entry-badge entry-badge-${badge.tone}`}>{badge.tone === 'warn' && <svg aria-hidden="true" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4l9 16H3z" /><path d="M12 10v4" /></svg>}{badge.text}</span>}
                  {expense.receiptImage && <span className="entry-badge entry-badge-ok">有單據</span>}</span>
              </span>
              <span className="entry-amount"><strong>{money(expense.currency, expense.amount)}</strong><small>{expense.currency === 'TWD' ? '' : twd === null ? '未換算' : `≈ ${ntd(twd)}`}</small></span>
            </button>
          </li>;
        })}
      </ul> : <div className="day-empty"><p className="day-empty-title">這一頁還是空白的</p><p>按下方「記一筆」或「拍收據」，花費就會寫在這一天。</p></div>}
    </div>
  </section>;
}
