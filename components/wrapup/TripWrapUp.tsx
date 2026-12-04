import React, { useState } from 'react';
import { categoryTotalsInTwd, dailyTotalsInTwd, expenseCategoryLabels, sumInTwd, tripDay, type CrossBorderItem, type Expense, type ExchangeRate } from '../../domain/expenses';
import type { TripDisruption } from '../../domain/tripDisruptions';
import { wrapUpStatus, type WrapUp } from '../../domain/wrapUp';
import { money, ntd, shortDate } from '../ledger/format';
import ReconcileSheet from './ReconcileSheet';

type Step = { id: string; title: string; done: boolean; detail: string; action?: { label: string; run: () => void }; manual?: { label: string; run: () => void } };

export default function TripWrapUp({ currencyIssues = 0, trip, expenses, items, rates, disruptions, wrapUp, onChange, onOpenLedger, onOpenDisruptions, onBackup, onNewTrip }: {
  currencyIssues?: number;
  trip: { start: string; end: string };
  expenses: Expense[];
  items: CrossBorderItem[];
  rates: ExchangeRate[];
  disruptions: TripDisruption[];
  wrapUp: WrapUp;
  onChange: (next: WrapUp) => void;
  onOpenLedger: (view: 'daily' | 'overview') => void;
  onOpenDisruptions: () => void;
  onBackup: () => Promise<void>;
  onNewTrip: () => void;
}) {
  const [reconciling, setReconciling] = useState(false);
  const [backupBusy, setBackupBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const status = wrapUpStatus({ expenses, items, rates, disruptions, wrapUp, currencyIssues });

  const backup = async () => {
    setBackupBusy(true); setNotice('');
    try { await onBackup(); setNotice('備份已準備下載。請把檔案存到雲端硬碟或電腦。'); }
    catch (cause) { setNotice(cause instanceof Error ? cause.message : '無法下載備份。'); }
    finally { setBackupBusy(false); }
  };

  const steps: Step[] = [
    { id: 'rates', title: '補上匯率', done: status.rates.done,
      detail: status.rates.done ? (expenses.length ? '每筆支出都能換算成新臺幣。' : '這趟沒有記帳。') : [status.rates.missing.length ? `${status.rates.missing.map(item => `${item.count} 筆 ${item.currency}`).join('、')} 支出還沒有換成新臺幣的匯率，總花費因此少算。` : '', currencyIssues ? `另有 ${currencyIssues} 處幣別或匯率方向可能記錯，之前記的支出因此套不到匯率，可一次修正。` : ''].filter(Boolean).join(''),
      action: status.rates.done ? undefined : { label: status.rates.missing.length ? '去補匯率' : '去修正', run: () => onOpenLedger('overview') } },
    { id: 'items', title: '標記跨境物品', done: status.items.done,
      detail: status.items.done ? (status.items.total ? '每件物品都已標記帶回或在當地用掉。' : '這趟沒有記錄跨境物品。') : `還有 ${status.items.undecided} 件沒標記要帶回還是在當地用掉。`,
      action: status.items.done ? undefined : { label: '去標記', run: () => onOpenLedger('overview') } },
    { id: 'claim', title: '整理保險理賠資料', done: status.claim.done,
      detail: !status.claim.applicable ? '這趟沒有記錄航班變動，不需要整理。' : `${status.claim.disruptions} 筆航班變動，${status.claim.related} 筆相關支出、${status.claim.receipts} 張單據影像。理賠期限與所需文件請向保險公司確認。`,
      action: status.claim.applicable ? { label: '查看航班變動', run: onOpenDisruptions } : undefined,
      manual: status.claim.applicable ? { label: wrapUp.claimDone ? '改回未完成' : '整理好了', run: () => onChange({ ...wrapUp, claimDone: !wrapUp.claimDone }) } : undefined },
    { id: 'reconcile', title: '信用卡對帳', done: status.reconcile.done,
      detail: !status.reconcile.applicable ? '這趟沒有記錄信用卡支出。' : `${status.reconcile.total} 筆信用卡支出（${status.reconcile.totals.map(total => money(total.currency, total.amount)).join('、')}），已對上 ${status.reconcile.matched} 筆。`,
      action: status.reconcile.applicable ? { label: status.reconcile.matched ? '繼續對帳' : '開始對帳', run: () => setReconciling(true) } : undefined,
      manual: status.reconcile.applicable && status.reconcile.matched < status.reconcile.total ? { label: wrapUp.reconcileDone ? '改回未完成' : '標記已對完', run: () => onChange({ ...wrapUp, reconcileDone: !wrapUp.reconcileDone }) } : undefined },
    { id: 'backup', title: '備份這趟旅程', done: status.backup.done,
      detail: status.backup.done ? `已在 ${new Date(status.backup.at).toLocaleDateString('zh-TW')} 下載備份。` : '下載一份本機備份，換手機或清除瀏覽器資料也不會遺失。',
      action: { label: backupBusy ? '準備中…' : status.backup.done ? '再下載一次' : '下載備份', run: () => void backup() } },
  ];

  const total = sumInTwd(expenses, rates);
  const recordedDays = new Set(expenses.filter(expense => tripDay(expense.date, trip) !== null).map(expense => expense.date)).size;
  const peak = dailyTotalsInTwd(expenses, rates, trip).days.filter(day => day.twd !== null).sort((a, b) => Number(b.twd) - Number(a.twd))[0];
  const categories = categoryTotalsInTwd(expenses, rates).filter(item => item.twd !== null).sort((a, b) => Number(b.twd) - Number(a.twd));
  const share = categories[0] && total.twd !== null && Number(total.twd) > 0 ? Math.round(Number(categories[0].twd) / Number(total.twd) * 100) : null;
  const allDone = status.done === status.total;

  const list = <ul className="wrapup-steps">{steps.map(step => <li key={step.id} data-done={step.done || undefined}>
    <span className="wrapup-dot" aria-hidden="true">{step.done && <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12l5 5L20 6" /></svg>}</span>
    <div className="wrapup-step-body">
      <div className="wrapup-step-head"><h3>{step.title}</h3><span>{step.done ? '已完成' : '待處理'}</span></div>
      <p>{step.detail}</p>
      {(step.action || step.manual) && <div className="wrapup-step-actions">
        {step.action && <button type="button" className={step.done ? 'wrapup-secondary' : 'wrapup-primary'} disabled={step.id === 'backup' && backupBusy} onClick={step.action.run}>{step.action.label}</button>}
        {step.manual && <button type="button" className="wrapup-secondary" onClick={step.manual.run}>{step.manual.label}</button>}
      </div>}
    </div>
  </li>)}</ul>;

  return <div className="wrapup">
    <section className="wrapup-card" aria-labelledby="wrapup-title">
      <div className="wrapup-head"><h2 id="wrapup-title">{allDone ? '旅後整理完成' : '旅後整理'}</h2><p>{status.done} / {status.total} 完成</p></div>
      <div className="wrapup-progress" role="progressbar" aria-label="旅後整理進度" aria-valuemin={0} aria-valuemax={status.total} aria-valuenow={status.done}><span style={{ width: `${status.done / status.total * 100}%` }} /></div>
      {allDone ? <><p className="wrapup-done-note">全部整理好了，這趟旅程的資料都還在，隨時能回來看。</p><details className="wrapup-review"><summary>查看整理項目</summary>{list}</details></> : list}
      {notice && <p role="status" className="wrapup-notice">{notice}</p>}
    </section>

    <section className="wrapup-summary" aria-labelledby="wrapup-summary-title">
      <div className="wrapup-summary-head"><h2 id="wrapup-summary-title">這趟的結算</h2><button type="button" onClick={() => onOpenLedger('overview')}>打開帳本</button></div>
      <dl>
        <div><dt>總花費</dt><dd>{expenses.length ? (total.twd === null ? '尚未換算' : `約 ${ntd(total.twd)}`) : 'NT$0'}</dd>{total.unconverted.length > 0 && <dd className="wrapup-summary-note">補完匯率後會更新</dd>}</div>
        <div><dt>記帳</dt><dd>{expenses.length} 筆{recordedDays ? `・${recordedDays} 天` : ''}</dd>{recordedDays > 0 && total.twd !== null && <dd className="wrapup-summary-note">平均每天約 {ntd(Number(total.twd) / recordedDays)}</dd>}</div>
        <div><dt>花最多的一天</dt><dd>{peak ? `第 ${peak.day} 天・${shortDate(peak.date)}` : '—'}</dd></div>
        <div><dt>花最多的類別</dt><dd>{categories[0] ? `${expenseCategoryLabels[categories[0].key]}${share !== null ? ` ${share}%` : ''}` : '—'}</dd></div>
      </dl>
    </section>

    <button type="button" className="wrapup-next" onClick={onNewTrip}>
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M12 5v14" /><path d="M5 12h14" /></svg>開始規劃下一趟</button>

    {reconciling && <ReconcileSheet expenses={expenses} rates={rates} trip={trip} wrapUp={wrapUp} onChange={onChange} onClose={() => setReconciling(false)} />}
  </div>;
}
