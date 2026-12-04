import React, { useState } from 'react';
import { carryStateLabels, categoryTotalsInTwd, dailyTotalsInTwd, expenseCategoryLabels, expenseTotals, paymentLabels, paymentTotalsInTwd, shoppingByCarryState, sumInTwd, tripDay, type CarryState, type CrossBorderItem, type Expense, type ExchangeRate } from '../../domain/expenses';
import ExpenseExchange from '../ExpenseExchange';
import CrossBorderTab from '../CrossBorderTab';
import { money, ntd, shortDate } from './format';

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

function TotalCard({ expenses, rates, trip }: { expenses: Expense[]; rates: ExchangeRate[]; trip: { start: string; end: string } }) {
  const total = sumInTwd(expenses, rates);
  const recordedDays = new Set(expenses.filter(expense => tripDay(expense.date, trip) !== null).map(expense => expense.date)).size;
  const payments = paymentTotalsInTwd(expenses, rates);
  return <section className="overview-card" aria-labelledby="expense-summary-title">
    <h3 id="expense-summary-title" className="overview-kicker">這趟旅程花了</h3>
    <p className="overview-total">{total.twd === null ? '尚未換算' : `約 ${ntd(total.twd)}`}</p>
    <p className="overview-sub">{expenses.length} 筆{recordedDays && total.twd !== null ? `・已記帳 ${recordedDays} 天，平均每天約 ${ntd(Number(total.twd) / recordedDays)}` : ''}</p>
    {total.unconverted.length > 0 && <p className="expense-summary-note">另有 {total.unconverted.map(item => money(item.currency, item.amount)).join('、')} 還沒有換成 TWD 的匯率，未計入。可在下方「匯率估算」新增。</p>}
    <h4 className="expense-summary-subtitle">依類別</h4>
    <BarList label="各類別花費" rows={categoryTotalsInTwd(expenses, rates)} names={expenseCategoryLabels} total={total.twd} />
    {payments.some(row => row.key !== 'unknown') && <>
      <h4 className="expense-summary-subtitle">依付款方式</h4>
      <BarList label="各付款方式花費" rows={payments} names={paymentLabels} total={total.twd} />
    </>}
  </section>;
}

function DailySpend({ expenses, rates, trip, today }: { expenses: Expense[]; rates: ExchangeRate[]; trip: { start: string; end: string }; today: string }) {
  const [shoppingOnly, setShoppingOnly] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const { days, outside } = dailyTotalsInTwd(expenses, rates, trip, shoppingOnly ? expense => expense.category === 'shopping' : undefined);
  const values = days.map(day => Number(day.twd ?? 0));
  const largest = Math.max(0, ...values);
  const peak = largest > 0 ? values.indexOf(largest) : -1;
  const shown = picked ?? (peak >= 0 ? peak : null);
  const word = shoppingOnly ? '購物' : '花費';
  const describe = (index: number) => {
    const day = days[index];
    const label = `第 ${day.day} 天・${shortDate(day.date)}${day.date === today ? '（今天）' : ''}`;
    if (!day.count) return `${label}：還沒有${word}`;
    return `${label}：${day.twd === null ? '尚未換算' : `${word}約 ${ntd(day.twd)}`}（${day.count} 筆${day.unconverted.length && day.twd !== null ? '，部分未換算' : ''}）`;
  };
  const choose = (only: boolean) => { setShoppingOnly(only); setPicked(null); };
  if (!days.length) return null;
  return <section className="overview-card" aria-labelledby="daily-spend-title">
    <div className="overview-card-head">
      <h3 id="daily-spend-title">每日花費</h3>
      <div className="overview-toggle" role="group" aria-label="圖表範圍">
        <button type="button" aria-pressed={!shoppingOnly} onClick={() => choose(false)}>全部</button>
        <button type="button" aria-pressed={shoppingOnly} onClick={() => choose(true)}>只看購物</button>
      </div>
    </div>
    <p className="analysis-readout" aria-live="polite">{shown !== null ? describe(shown) : `還沒有${word}`}</p>
    <div className="daily-chart" role="group" aria-label={`每日${word}長條圖`}>
      {days.map((day, index) => {
        const value = values[index];
        const isToday = day.date === today;
        return <button type="button" key={day.date} className="daily-column" aria-pressed={shown === index} aria-label={describe(index)}
          onPointerEnter={() => setPicked(index)} onFocus={() => setPicked(index)} onClick={() => setPicked(index)}>
          <span className="daily-plot">
            {index === peak && <span className="daily-peak">{ntd(value)}</span>}
            {value > 0 && <span className="daily-bar" style={{ height: `${Math.max(3, value / largest * 100)}%` }} />}
            {value === 0 && day.count > 0 && <span className="daily-unconverted">未換算</span>}
          </span>
          <span className={isToday ? 'daily-label daily-label-today' : 'daily-label'}>{isToday ? '今天' : `D${day.day}`}</span>
        </button>;
      })}
    </div>
    {outside.count > 0 && <p className="expense-summary-note">另有 {outside.count} 筆沒有日期或不在旅程期間{outside.twd !== null ? `（約 ${ntd(outside.twd)}）` : ''}，未列入圖表。</p>}
    <details className="analysis-table"><summary>以表格檢視</summary>
      <table><thead><tr><th scope="col">日期</th><th scope="col">{word}</th><th scope="col">筆數</th></tr></thead>
        <tbody>{days.map(day => <tr key={day.date}><th scope="row">第 {day.day} 天 {shortDate(day.date)}</th><td>{day.count ? (day.twd === null ? '尚未換算' : ntd(day.twd)) : '—'}</td><td>{day.count}</td></tr>)}</tbody></table>
    </details>
  </section>;
}

// Categorical slots 1-4 of the reference palette, validated adjacent-pair on the card surface #fffdf8.
// Aqua and yellow sit under 3:1, so every segment is also named with its amount in the legend.
const CARRY_COLORS: Record<CarryState, { fill: string; ink: string }> = {
  carry: { fill: '#2a78d6', ink: '#ffffff' },
  undecided: { fill: '#eb6834', ink: '#0b0b0b' },
  local: { fill: '#1baf7a', ink: '#0b0b0b' },
  unmarked: { fill: '#eda100', ink: '#0b0b0b' },
};

function CarryHome({ expenses, items, rates }: { expenses: Expense[]; items: CrossBorderItem[]; rates: ExchangeRate[] }) {
  const rows = shoppingByCarryState(expenses, items, rates);
  const total = rows.reduce((sum, row) => sum + Number(row.twd ?? 0), 0);
  const [selected, setSelected] = useState<CarryState | null>(null);
  if (!rows.length) return null;
  const share = (row: typeof rows[number]) => total > 0 ? Math.round(Number(row.twd ?? 0) / total * 100) : 0;
  const describe = (row: typeof rows[number]) => `${carryStateLabels[row.key]}：${row.twd === null ? '尚未換算' : `約 ${ntd(row.twd)}・${share(row)}%`}（${row.count} 筆）`;
  const focused = rows.find(row => row.key === selected);
  return <section className="overview-card" aria-labelledby="carry-home-title">
    <h3 id="carry-home-title">購物要帶回的有多少</h3>
    <p className="overview-sub">依跨境物品清單標記的處理方式分類</p>
    <p className="analysis-readout" aria-live="polite">{focused ? describe(focused) : total > 0 ? `購物合計約 ${ntd(total)}，點選色塊查看各部分` : '購物支出尚未換算成新臺幣'}</p>
    {total > 0 && <div className="carry-bar" role="group" aria-label="購物帶回比例">
      {rows.filter(row => Number(row.twd ?? 0) > 0).map(row => <button type="button" key={row.key} className="carry-segment" aria-pressed={selected === row.key} aria-label={describe(row)}
        style={{ flexGrow: Number(row.twd), background: CARRY_COLORS[row.key].fill, color: CARRY_COLORS[row.key].ink }}
        onPointerEnter={() => setSelected(row.key)} onFocus={() => setSelected(row.key)} onClick={() => setSelected(row.key)}>
        {share(row) >= 14 && <span>{share(row)}%</span>}
      </button>)}
    </div>}
    <ul className="carry-legend">{rows.map(row => <li key={row.key}>
      <span className="carry-swatch" style={{ background: CARRY_COLORS[row.key].fill }} aria-hidden="true" />
      <span className="carry-name">{carryStateLabels[row.key]}</span>
      <span className="carry-amount">{row.twd === null ? '尚未換算' : ntd(row.twd)}<small>{row.count} 筆</small></span>
    </li>)}</ul>
    {rows.some(row => row.key === 'unmarked' || row.key === 'undecided') && <p className="expense-summary-note">「尚未標記」「尚未決定」的購物，可在下方跨境物品清單決定要不要帶回；一筆支出連結多件物品時，以最需要注意的狀態計算。</p>}
  </section>;
}

export default function LedgerOverview({ currencyCheck, expenses, items, rates, trip, today, defaultDestination, onItemsChange, onRatesChange }: {
  currencyCheck?: React.ReactNode;
  expenses: Expense[];
  items: CrossBorderItem[];
  rates: ExchangeRate[];
  trip: { start: string; end: string };
  today: string;
  defaultDestination: CrossBorderItem['destination'];
  onItemsChange: (items: CrossBorderItem[]) => void;
  onRatesChange: (rates: ExchangeRate[]) => void;
}) {
  return <div className="ledger-overview">
    {currencyCheck}
    {expenses.length ? <>
      <TotalCard expenses={expenses} rates={rates} trip={trip} />
      <DailySpend expenses={expenses} rates={rates} trip={trip} today={today} />
      <CarryHome expenses={expenses} items={items} rates={rates} />
    </> : <section className="overview-card"><h3>還沒有支出</h3><p className="overview-sub">切到「每日帳本」按「記一筆」，這裡就會出現花費統計。</p></section>}
    <section className="overview-card" aria-labelledby="currency-title">
      <h3 id="currency-title">原幣合計與匯率</h3>
      {expenses.length > 0 && <div className="expense-totals" aria-label="各幣別支出合計">{expenseTotals(expenses).map(total => <div key={total.currency}><span>{total.currency}</span><strong>{total.amount}</strong></div>)}</div>}
      <ExpenseExchange expenses={expenses} rates={rates} onChange={onRatesChange} />
    </section>
    <CrossBorderTab expenses={expenses} items={items} rates={rates} defaultDestination={defaultDestination} onChange={onItemsChange} />
  </div>;
}
