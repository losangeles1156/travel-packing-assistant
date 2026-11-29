import React, { useEffect, useState } from 'react';
import { localToday, type CrossBorderItem, type Expense, type ExchangeRate } from '../domain/expenses';
import type { TripDisruption } from '../domain/tripDisruptions';
import type { ReceiptRequest } from '../domain/receiptText';
import ExpenseSummary from './ExpenseSummary';
import ShoppingAnalysis from './ShoppingAnalysis';
import TripExpenses, { type OpenRequest } from './TripExpenses';
import CrossBorderTab from './CrossBorderTab';

export type LedgerContext = { listId: string | null; trip: { start: string; end: string }; destination: string; disruptions: TripDisruption[] };

export default function LedgerTab({ context, expenses, items, rates, defaultDestination, receiptRequest, onReceiptRequestHandled, onExpensesChange, onItemsChange, onRatesChange, onOpenJourney }: {
  context: LedgerContext | null;
  expenses: Expense[];
  items: CrossBorderItem[];
  rates: ExchangeRate[];
  defaultDestination: CrossBorderItem['destination'];
  receiptRequest: ReceiptRequest | null;
  onReceiptRequestHandled: () => void;
  onExpensesChange: (expenses: Expense[], items: CrossBorderItem[]) => void;
  onItemsChange: (items: CrossBorderItem[]) => void;
  onRatesChange: (rates: ExchangeRate[]) => void;
  onOpenJourney: () => void;
}) {
  const [openRequest, setOpenRequest] = useState<OpenRequest | null>(null);
  useEffect(() => {
    if (!receiptRequest || !context?.listId) return;
    setOpenRequest({ id: receiptRequest.id, mode: 'receipt', text: receiptRequest.text });
    onReceiptRequestHandled();
  }, [receiptRequest?.id, context?.listId]);

  if (!context?.listId) return <div className="ledger-page">
    <section className="trip-documents ledger-empty"><h2>旅遊記帳</h2><p>記帳會歸在旅程底下。請先在「我的旅程」建立或選擇一趟旅程。</p>
      <button type="button" onClick={onOpenJourney}>前往我的旅程</button></section>
  </div>;

  const { trip, destination, disruptions } = context;
  const today = localToday();
  return <div className="ledger-page">
    <header className="ledger-header">
      <div><p className="dashboard-kicker">TRIP LEDGER</p><h2>旅遊記帳</h2><p>{destination}・{trip.start} → {trip.end}</p></div>
      <div className="ledger-actions">
        <button type="button" onClick={() => setOpenRequest({ id: Date.now(), mode: 'manual' })}>＋ 新增支出</button>
        <button type="button" className="receipt-capture-button" onClick={() => setOpenRequest({ id: Date.now(), mode: 'receipt', text: '' })}><i className="fa-solid fa-camera" aria-hidden="true" /> 拍收據記帳</button>
      </div>
    </header>
    {expenses.length > 0 && <ExpenseSummary expenses={expenses} rates={rates} trip={trip} today={today} />}
    <ShoppingAnalysis expenses={expenses} items={items} rates={rates} trip={trip} />
    <TripExpenses key={context.listId} expenses={expenses} items={items} disruptions={disruptions} rates={rates} onRatesChange={onRatesChange} defaultDestination={defaultDestination} trip={trip}
      openRequest={openRequest} onOpenRequestHandled={() => setOpenRequest(null)} onChange={onExpensesChange} />
    <CrossBorderTab expenses={expenses} items={items} rates={rates} defaultDestination={defaultDestination} onChange={onItemsChange} />
  </div>;
}
