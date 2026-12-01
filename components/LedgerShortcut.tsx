import React from 'react';
import { sumInTwd, type Expense, type ExchangeRate } from '../domain/expenses';

export default function LedgerShortcut({ expenses, rates, onOpen }: { expenses: Expense[]; rates: ExchangeRate[]; onOpen: () => void }) {
  const total = sumInTwd(expenses, rates);
  return <section className="trip-documents ledger-shortcut" aria-labelledby="ledger-shortcut-title">
    <div><h2 id="ledger-shortcut-title">旅途花費</h2>
      <p>{expenses.length ? `${expenses.length} 筆・${total.twd === null ? '尚未換算新臺幣' : `約 NT$${Math.round(Number(total.twd)).toLocaleString('zh-TW')}`}` : '還沒有記帳'}</p></div>
    <button type="button" onClick={onOpen}>打開旅遊記帳 <span aria-hidden="true">›</span></button>
  </section>;
}
