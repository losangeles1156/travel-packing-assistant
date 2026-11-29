import React, { useState } from 'react';
import { carryStateLabels, dailyShoppingInTwd, shoppingByCarryState, type CarryState, type CrossBorderItem, type Expense, type ExchangeRate } from '../domain/expenses';

const ntd = (amount: string | number) => `NT$${Math.round(Number(amount)).toLocaleString('zh-TW')}`;
const shortDate = (date: string) => { const d = new Date(`${date}T00:00:00Z`); return `${d.getUTCMonth() + 1}/${d.getUTCDate()}`; };
// Categorical slots 1-4 of the reference palette, validated adjacent-pair on the card surface #fffdf8.
// Aqua and yellow sit under 3:1, so every segment is also named with its amount in the legend.
const CARRY_COLORS: Record<CarryState, { fill: string; ink: string }> = {
  carry: { fill: '#2a78d6', ink: '#ffffff' },
  undecided: { fill: '#eb6834', ink: '#0b0b0b' },
  local: { fill: '#1baf7a', ink: '#0b0b0b' },
  unmarked: { fill: '#eda100', ink: '#0b0b0b' },
};

function DailyShopping({ expenses, rates, trip }: { expenses: Expense[]; rates: ExchangeRate[]; trip: { start: string; end: string } }) {
  const { days, outside } = dailyShoppingInTwd(expenses, rates, trip);
  const values = days.map(day => Number(day.twd ?? 0));
  const largest = Math.max(0, ...values);
  const peak = largest > 0 ? values.indexOf(largest) : -1;
  const [selected, setSelected] = useState<number | null>(null);
  const shown = days[selected ?? peak];
  const describe = (day: typeof days[number]) => `第 ${day.day} 天・${shortDate(day.date)}：${day.count ? `${day.twd === null ? '尚未換算' : `約 ${ntd(day.twd)}`}（購物 ${day.count} 筆${day.unconverted.length && day.twd !== null ? '，部分未換算' : ''}）` : '沒有購物'}`;
  if (!days.length) return null;
  return <figure className="analysis-card">
    <figcaption><h4>每日購物金額</h4><p>新臺幣，依你記錄的匯率換算</p></figcaption>
    <p className="analysis-readout" aria-live="polite">{shown ? describe(shown) : '還沒有購物支出'}</p>
    <div className="daily-chart" role="group" aria-label="每日購物金額長條圖">
      {days.map((day, index) => {
        const value = values[index];
        return <button type="button" key={day.date} className="daily-column" aria-pressed={selected === index} aria-label={describe(day)}
          onPointerEnter={() => setSelected(index)} onFocus={() => setSelected(index)} onClick={() => setSelected(index)}>
          <span className="daily-plot">
            {index === peak && <span className="daily-peak">{ntd(value)}</span>}
            {value > 0 && <span className="daily-bar" style={{ height: `${Math.max(3, value / largest * 100)}%` }} />}
            {value === 0 && day.count > 0 && <span className="daily-unconverted" title="尚未換算">?</span>}
          </span>
          <span className="daily-label">D{day.day}</span>
        </button>;
      })}
    </div>
    {outside.count > 0 && <p className="expense-summary-note">另有 {outside.count} 筆購物沒有日期或不在旅程期間{outside.twd !== null ? `（約 ${ntd(outside.twd)}）` : ''}，未列入圖表。</p>}
    <details className="analysis-table"><summary>以表格檢視</summary>
      <table><thead><tr><th scope="col">日期</th><th scope="col">購物金額</th><th scope="col">筆數</th></tr></thead>
        <tbody>{days.map(day => <tr key={day.date}><th scope="row">第 {day.day} 天 {shortDate(day.date)}</th><td>{day.count ? (day.twd === null ? '尚未換算' : ntd(day.twd)) : '—'}</td><td>{day.count}</td></tr>)}</tbody></table>
    </details>
  </figure>;
}

function CarryHome({ expenses, items, rates }: { expenses: Expense[]; items: CrossBorderItem[]; rates: ExchangeRate[] }) {
  const rows = shoppingByCarryState(expenses, items, rates);
  const total = rows.reduce((sum, row) => sum + Number(row.twd ?? 0), 0);
  const [selected, setSelected] = useState<CarryState | null>(null);
  if (!rows.length) return null;
  const share = (row: typeof rows[number]) => total > 0 ? Math.round(Number(row.twd ?? 0) / total * 100) : 0;
  const describe = (row: typeof rows[number]) => `${carryStateLabels[row.key]}：${row.twd === null ? '尚未換算' : `約 ${ntd(row.twd)}・${share(row)}%`}（${row.count} 筆）`;
  const focused = rows.find(row => row.key === selected);
  return <figure className="analysis-card">
    <figcaption><h4>購物帶回與在當地用掉</h4><p>依跨境物品清單標記的處理方式分類</p></figcaption>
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
  </figure>;
}

export default function ShoppingAnalysis({ expenses, items, rates, trip }: { expenses: Expense[]; items: CrossBorderItem[]; rates: ExchangeRate[]; trip: { start: string; end: string } }) {
  const hasShopping = expenses.some(expense => expense.category === 'shopping');
  return <section className="trip-documents shopping-analysis" aria-labelledby="shopping-analysis-title">
    <div className="trip-documents-heading"><div><h2 id="shopping-analysis-title">購物分析</h2><p>分類為「購物」的支出</p></div></div>
    {hasShopping ? <>
      <DailyShopping expenses={expenses} rates={rates} trip={trip} />
      <CarryHome expenses={expenses} items={items} rates={rates} />
    </> : <p className="trip-documents-empty">還沒有分類為「購物」的支出。新增支出時選「購物」，這裡就會出現每日金額與帶回分析。</p>}
  </section>;
}
