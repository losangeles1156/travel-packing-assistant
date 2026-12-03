import React, { useEffect, useRef, useState } from 'react';
import { CROSS_BORDER_ITEM_LIMIT, crossBorderItemFromExpense, linkExpenseItems, localToday, mayCarryHome, sumInTwd, tripDay, type CrossBorderItem, type Expense, type ExchangeRate } from '../domain/expenses';
import { expenseReturnCategories, prohibitedReturnCategories } from '../domain/returnItems';
import type { TripDisruption } from '../domain/tripDisruptions';
import type { ReceiptRequest } from '../domain/receiptText';
import DayLedger, { OTHER_DAY } from './ledger/DayLedger';
import ExpenseSheet, { type SheetRequest } from './ledger/ExpenseSheet';
import LedgerOverview from './ledger/LedgerOverview';
import { ntd, shortDate } from './ledger/format';
import { tripPhase } from '../domain/wrapUp';
import { countryCurrency, defaultEntryCurrency, reversedRates, suspectedCurrencyFixes } from '../domain/currencyCheck';
import { confirmCurrencies, loadConfirmedCurrencies } from '../services/currencyReview';
import CurrencyCheck from './ledger/CurrencyCheck';
import DeclareMeter from './ledger/DeclareMeter';

export type LedgerContext = { listId: string | null; trip: { start: string; end: string }; destination: string; disruptions: TripDisruption[] };
type RiskAlert = { expenseId: string; labels: string[]; category: CrossBorderItem['category'] };


export default function LedgerTab({ onOpenCheckpoint, initialView, context, country, expenses, items, rates, defaultDestination, receiptRequest, onReceiptRequestHandled, onExpensesChange, onItemsChange, onRatesChange, onOpenJourney }: {
  key?: string;
  initialView?: 'daily' | 'overview';
  onOpenCheckpoint?: (checkpoint: string) => void;
  context: LedgerContext | null;
  country: string;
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
  const today = localToday();
  const trip = context?.trip ?? { start: '', end: '' };
  const [view, setView] = useState<'daily' | 'overview'>(initialView ?? 'daily');
  const [chosenDay, setChosenDay] = useState<string>(() => {
    if (tripDay(today, trip)) return today;
    const latest = [...expenses].reverse().find(expense => tripDay(expense.date, trip));
    return latest?.date ?? trip.start;
  });
  const [sheet, setSheet] = useState<SheetRequest | null>(null);
  const [riskAlert, setRiskAlert] = useState<RiskAlert | null>(null);
  const [notice, setNotice] = useState('');
  const alertRef = useRef<HTMLDivElement>(null);

  const hasOutside = expenses.some(expense => tripDay(expense.date, trip) === null);
  const selected = chosenDay === OTHER_DAY ? (hasOutside ? OTHER_DAY : trip.start) : tripDay(chosenDay, trip) ? chosenDay : trip.start;
  // The trip's most used foreign currency, so an entry never starts in TWD by accident (the old form did, and those entries missed the rate).
  const defaultCurrency = defaultEntryCurrency(expenses, country);
  const [, setConfirmed] = useState(0);

  const openSheet = (receipt: ReceiptRequest | null) => {
    const date = selected === OTHER_DAY ? '' : selected;
    setView('daily'); setNotice('');
    setSheet({ key: Date.now(), date, dateIsDefault: !!date, currency: defaultCurrency, receipt });
  };

  useEffect(() => {
    if (!receiptRequest || !context?.listId) return;
    openSheet({ id: receiptRequest.id, text: receiptRequest.text });
    onReceiptRequestHandled();
  }, [receiptRequest?.id, context?.listId]);

  const linkedIds = new Set(items.map(item => item.expenseId).filter(Boolean));
  const riskExpense = riskAlert && !sheet && !linkedIds.has(riskAlert.expenseId) ? expenses.find(expense => expense.id === riskAlert.expenseId) : undefined;
  useEffect(() => { if (riskExpense) alertRef.current?.focus(); }, [riskExpense?.id]);

  if (!context?.listId) return <div className="ledger-page">
    <section className="trip-documents ledger-empty"><h2>消費與申報</h2><p>記帳會歸在旅程底下。請先建立或選擇一趟旅程。</p>
      <button type="button" onClick={onOpenJourney}>建立或選擇旅程</button></section>
  </div>;

  const save = (entry: Expense, linked: string[]) => {
    const editingId = sheet?.expense?.id;
    if (!editingId && expenses.length >= 2000) { setNotice('每趟旅程最多記錄 2,000 筆支出。'); return; }
    const nextItems = linkExpenseItems(items, entry.id, linked);
    const risks = mayCarryHome(entry) ? expenseReturnCategories(entry).filter(risk => prohibitedReturnCategories.has(risk.id)) : [];
    onExpensesChange(editingId ? expenses.map(expense => expense.id === editingId ? entry : expense) : [...expenses, entry], nextItems);
    setRiskAlert(risks.length && !nextItems.some(item => item.expenseId === entry.id) ? { expenseId: entry.id, labels: risks.map(risk => risk.label), category: risks[0].id as CrossBorderItem['category'] } : null);
    setChosenDay(tripDay(entry.date, trip) ? entry.date : OTHER_DAY);
    setSheet(null);
    setNotice(editingId ? '已更新這筆支出，請等待本機儲存完成。' : '已記下這筆，請等待本機儲存完成。');
  };

  const remove = (expense: Expense) => {
    if (!window.confirm('確定刪除這筆支出及其單據影像？已連結的跨境物品會保留。')) return;
    onExpensesChange(expenses.filter(item => item.id !== expense.id), linkExpenseItems(items, expense.id, []));
    setSheet(null);
    setNotice('已刪除這筆支出，請等待本機儲存完成。');
  };

  const resolveRisk = (expense: Expense, intent: 'local' | 'undecided') => {
    if (!riskAlert) return;
    if (items.length >= CROSS_BORDER_ITEM_LIMIT) { setNotice('跨境物品清單已達上限。'); return; }
    onItemsChange([...items, crossBorderItemFromExpense(expense, defaultDestination, riskAlert.category, intent)]);
    setRiskAlert(null);
    setNotice(intent === 'local' ? `已記下「${expense.title}」會在當地吃完，不列入入境檢核。` : `已將「${expense.title}」加入跨境物品檢核，可在「旅程總覽」的「跨境物品清單」確認。`);
  };

  const total = sumInTwd(expenses, rates);
  const tripCurrency = countryCurrency[country];
  const fixes = suspectedCurrencyFixes(expenses, trip, tripCurrency, loadConfirmedCurrencies(context.listId));
  const currencyIssues = fixes.length + reversedRates(expenses, rates).length;
  const currencyCheck = <CurrencyCheck expenses={expenses} rates={rates} trip={trip} fixes={fixes}
    onExpensesChange={next => onExpensesChange(next, items)} onRatesChange={onRatesChange}
    onConfirm={ids => { if (context.listId) confirmCurrencies(context.listId, ids); setConfirmed(value => value + 1); }} />;
  const alert = riskExpense && riskAlert ? <div ref={alertRef} tabIndex={-1} className="cb-prohibited-banner expense-risk-alert" aria-labelledby="expense-risk-title">
    <i className="fa-solid fa-triangle-exclamation" aria-hidden="true" />
    <div>
      <strong id="expense-risk-title">「{riskExpense.title}」可能含有不能帶回台灣的品項</strong>
      <p className="cb-risk-tags">{riskAlert.labels.map(label => <span key={label} className="cb-risk-tag cb-risk-danger">{label}</span>)}</p>
      <p>新鮮蔬果、肉類及肉製品通常禁止帶入台灣。請在當地吃完，或確認可以攜帶後再帶回。</p>
      <div className="expense-risk-actions">
        <button type="button" onClick={() => resolveRisk(riskExpense, 'local')}>會在當地吃完</button>
        <button type="button" onClick={() => resolveRisk(riskExpense, 'undecided')}>加入跨境檢核</button>
        <button type="button" onClick={() => setRiskAlert(null)}>稍後再說</button>
      </div>
    </div>
  </div> : null;

  return <div className="ledger-page">
    <header className="ledger-header">
      <div className="ledger-title">
        <p className="ledger-kicker">{context.destination}・{shortDate(trip.start)} – {shortDate(trip.end)}{tripPhase(today, trip) === 'after' ? '・已結束' : ''}</p>
        <h2>消費與申報</h2>
      </div>
      <div className="ledger-sum">
        <span>旅程累計</span>
        <strong>{expenses.length ? (total.twd === null ? '尚未換算' : `約 ${ntd(total.twd)}`) : 'NT$0'}</strong>
        <span>{expenses.length} 筆{total.twd !== null && total.unconverted.length ? '・部分未換算' : ''}</span>
      </div>
    </header>
    <DeclareMeter expenses={expenses} items={items} rates={rates} tripCurrency={tripCurrency} onOpenCustoms={onOpenCheckpoint ? () => onOpenCheckpoint('customs') : undefined} />
    <div className="ledger-switch" role="group" aria-label="帳本檢視">
      <button type="button" aria-pressed={view === 'daily'} onClick={() => setView('daily')}>每日帳本</button>
      <button type="button" aria-pressed={view === 'overview'} onClick={() => setView('overview')}>旅程總覽</button>
    </div>
    {notice && <p role="status" className="ledger-notice">{notice}</p>}
    {view === 'daily' && currencyIssues > 0 && <button type="button" className="ledger-currency-banner" onClick={() => setView('overview')}>
      <span><strong>{fixes.length ? `${fixes.length} 筆支出的幣別可能記錯` : '有一組匯率方向記反了'}</strong>所以套不到匯率，到「旅程總覽」一次修正</span><span aria-hidden="true">›</span></button>}

    {view === 'daily'
      ? <DayLedger expenses={expenses} items={items} rates={rates} trip={trip} today={today} selected={selected} onSelect={setChosenDay} alert={alert}
          onEdit={expense => { setNotice(''); setSheet({ key: Date.now(), expense, date: expense.date, dateIsDefault: false, currency: expense.currency, receipt: null }); }} />
      : <LedgerOverview currencyCheck={currencyCheck} expenses={expenses} items={items} rates={rates} trip={trip} today={today} defaultDestination={defaultDestination} onItemsChange={onItemsChange} onRatesChange={onRatesChange} />}

    <div className="ledger-fab">
      <button type="button" className="ledger-fab-secondary" onClick={() => openSheet({ id: Date.now(), text: '' })}>
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>拍收據</button>
      <button type="button" className="ledger-fab-primary" onClick={() => openSheet(null)}>
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M12 5v14" /><path d="M5 12h14" /></svg>記一筆</button>
    </div>

    {sheet && <ExpenseSheet key={sheet.key} tripCurrency={tripCurrency} request={sheet} items={items} disruptions={context.disruptions} rates={rates} trip={trip}
      onSave={save} onDelete={remove} onClose={() => setSheet(null)} />}
  </div>;
}
