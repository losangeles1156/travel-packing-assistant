import React, { useEffect, useRef, useState } from 'react';
import { estimateExchange, expenseCategoryLabels, isExpense, mayCarryHome, paymentLabels, type CrossBorderItem, type Expense, type ExchangeRate } from '../../domain/expenses';
import { expenseReturnCategories, prohibitedReturnCategories } from '../../domain/returnItems';
import type { ReceiptRequest } from '../../domain/receiptText';
import type { TripDisruption } from '../../domain/tripDisruptions';
import { prepareReceiptImage } from '../../services/receiptImage';
import ReceiptTextImport from '../ReceiptTextImport';
import { dayLabel, ntd } from './format';

export type SheetRequest = { key: number; expense?: Expense; date: string; dateIsDefault: boolean; currency: string; receipt?: ReceiptRequest | null };
type Draft = Omit<Expense, 'id'>;

const disruptionLabel = (event: TripDisruption) => `${event.original.title} · ${event.type === 'cancelled' ? '取消' : event.type === 'rescheduled' ? '改期' : '延誤'} · ${event.newDate || '日期未確認'}`;

export default function ExpenseSheet({ tripCurrency, request, items, disruptions, rates, trip, onSave, onDelete, onClose }: {
  key?: number;
  tripCurrency?: string;
  request: SheetRequest;
  items: CrossBorderItem[];
  disruptions: TripDisruption[];
  rates: ExchangeRate[];
  trip: { start: string; end: string };
  onSave: (entry: Expense, linkedItemIds: string[]) => void;
  onDelete: (expense: Expense) => void;
  onClose: () => void;
}) {
  const editing = request.expense;
  const [draft, setDraft] = useState<Draft>(() => {
    if (editing) { const { id: _id, ...rest } = editing; return rest; }
    return { title: '', amount: '', currency: request.currency, date: request.date, category: request.receipt ? 'shopping' : 'other', payment: 'unknown', disruptionId: '', receipt: 'unknown', note: '' };
  });
  // The prefilled date is a guess, so a pasted receipt may replace it until the user edits the field.
  const [dateIsDefault, setDateIsDefault] = useState(request.dateIsDefault);
  const [linkedIds, setLinkedIds] = useState<string[]>(() => editing ? items.filter(item => item.expenseId === editing.id).map(item => item.id) : []);
  const [receiptImage, setReceiptImage] = useState<string | undefined>(editing?.receiptImage);
  const [imageBusy, setImageBusy] = useState(false);
  const [imageError, setImageError] = useState('');
  const [error, setError] = useState('');
  const imageRequest = useRef(0);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft(previous => ({ ...previous, [key]: value }));
  const resetImage = () => { imageRequest.current++; setReceiptImage(undefined); setImageBusy(false); setImageError(''); };
  const chooseImage = async (file: File | undefined) => {
    if (!file) return;
    const requestId = ++imageRequest.current;
    setImageBusy(true); setImageError('');
    try { const image = await prepareReceiptImage(file); if (requestId === imageRequest.current) setReceiptImage(image); }
    catch (cause) { if (requestId === imageRequest.current) setImageError(cause instanceof Error ? cause.message : '無法處理圖片。'); }
    finally { if (requestId === imageRequest.current) setImageBusy(false); }
  };

  const amount = draft.amount.replace(/,/g, '').trim();
  const currency = draft.currency.trim().toUpperCase();
  const validAmount = /^\d{1,10}(\.\d{1,2})?$/.test(amount);
  const rate = rates.find(item => item.base === currency && item.target === 'TWD');
  const conversion = !validAmount ? '' : currency === 'TWD' ? '' : rate ? `≈ ${ntd(estimateExchange(amount, rate.rate))}（依你記錄的匯率 ${rate.rate}）` : `還沒有 ${currency || '這個幣別'} → TWD 的匯率，可在「旅程總覽」新增`;
  const risks = mayCarryHome(draft) ? expenseReturnCategories(draft).filter(risk => prohibitedReturnCategories.has(risk.id)) : [];
  const linkable = items.filter(item => !item.expenseId || item.expenseId === editing?.id);

  const save = () => {
    if (imageBusy) { setError('圖片仍在處理，請稍候。'); return; }
    const { returnItem: _legacy, receiptImage: _image, ...base } = draft;
    const entry: Expense = { ...base, ...(receiptImage ? { receiptImage } : {}), title: draft.title.trim(), amount, currency, note: draft.note.trim(), id: editing?.id || globalThis.crypto?.randomUUID?.() || `expense-${Date.now()}-${Math.random().toString(36).slice(2)}` };
    if (!isExpense(entry)) { setError('請確認名稱、金額（最多兩位小數）、三碼幣別與日期。'); return; }
    onSave(entry, linkedIds);
  };

  return <dialog ref={dialogRef} className="expense-sheet" aria-labelledby="expense-sheet-title" onCancel={event => { event.preventDefault(); onClose(); }}>
    <div className="expense-sheet-body">
      <div className="sheet-handle" aria-hidden="true" />
      <div className="sheet-head">
        <div><h2 id="expense-sheet-title">{editing ? '編輯支出' : '記一筆'}</h2><p>寫在 {dayLabel(draft.date, trip)}</p></div>
        <button type="button" className="sheet-close" aria-label="關閉" onClick={onClose}>
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12" /><path d="M18 6L6 18" /></svg>
        </button>
      </div>

      <ReceiptTextImport key={`${editing?.id ?? 'new'}-${request.key}`} seed={request.receipt}
        form={{ title: draft.title, amount: draft.amount, currency: draft.currency, date: dateIsDefault ? '' : draft.date, note: draft.note, category: draft.category, payment: draft.payment ?? 'unknown' }}
        onApply={next => { if (next.date) setDateIsDefault(false); setDraft(previous => ({ ...previous, ...next, date: next.date || previous.date, category: next.category as Expense['category'], payment: next.payment as Expense['payment'] })); }} />

      <div className="sheet-amount">
        <label htmlFor="sheet-amount">金額</label>
        <div className="sheet-amount-row">
          <input className="sheet-currency" aria-label="幣別（三碼）" value={draft.currency} maxLength={3} autoCapitalize="characters" onChange={event => set('currency', event.target.value.toUpperCase())} />
          <input id="sheet-amount" className="sheet-amount-input" inputMode="decimal" placeholder="0" value={draft.amount} onChange={event => set('amount', event.target.value)} />
        </div>
        {conversion && <p>{conversion}</p>}
        {currency === 'TWD' && tripCurrency && tripCurrency !== 'TWD' && <p className="sheet-currency-hint">這趟在國外，確定是新臺幣嗎？<button type="button" onClick={() => set('currency', tripCurrency)}>改成 {tripCurrency}</button></p>}
      </div>

      <label className="sheet-field">名稱<input value={draft.title} maxLength={200} placeholder="例如：藥妝店、高速巴士" onChange={event => set('title', event.target.value)} /></label>

      <fieldset className="sheet-chips">
        <legend>分類</legend>
        <div>{(Object.keys(expenseCategoryLabels) as Expense['category'][]).map(key =>
          <button type="button" key={key} aria-pressed={draft.category === key} onClick={() => set('category', key)}>{expenseCategoryLabels[key]}</button>)}</div>
      </fieldset>

      <fieldset className="sheet-chips">
        <legend>付款方式</legend>
        <div>{(Object.keys(paymentLabels) as NonNullable<Expense['payment']>[]).filter(key => key !== 'unknown').map(key =>
          <button type="button" key={key} aria-pressed={draft.payment === key} onClick={() => set('payment', draft.payment === key ? 'unknown' : key)}>{paymentLabels[key]}</button>)}</div>
      </fieldset>

      <label className="sheet-field">日期<input type="date" value={draft.date} onChange={event => { set('date', event.target.value); setDateIsDefault(false); }} /></label>

      {risks.length > 0 && <div role="note" className="sheet-risk">
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4l9 16H3z" /><path d="M12 10v4" /><path d="M12 17h.01" /></svg>
        <p><strong>看起來是{risks.map(risk => risk.label).join('、')}。</strong>帶回台灣通常須申報並接受檢疫；存檔後可選「會在當地吃完」或「加入跨境檢核」。</p>
      </div>}

      <details className="sheet-more" open={!!(editing && (editing.note || editing.receiptImage || editing.disruptionId || editing.receipt !== 'unknown' || linkedIds.length))}>
        <summary>更多：備註、單據、關聯物品與航班變動</summary>
        <label className="sheet-field">備註（選填）<textarea value={draft.note} maxLength={500} onChange={event => set('note', event.target.value)} /></label>
        <label className="sheet-field">單據狀態<select value={draft.receipt} onChange={event => set('receipt', event.target.value as Expense['receipt'])}><option value="unknown">未記錄</option><option value="needed">待保留</option><option value="kept">已保留</option></select></label>
        <label className="sheet-field">關聯航班變動（選填）<select value={draft.disruptionId} onChange={event => set('disruptionId', event.target.value)}>
          <option value="">不關聯</option>
          {draft.disruptionId && !disruptions.some(event => event.id === draft.disruptionId) && <option value={draft.disruptionId}>原變動紀錄已刪除</option>}
          {disruptions.map(event => <option key={event.id} value={event.id}>{disruptionLabel(event)}</option>)}
        </select></label>
        <fieldset className="sheet-links">
          <legend>連結這筆支出的物品</legend>
          {linkable.length ? linkable.map(item => <label key={item.id}><input type="checkbox" checked={linkedIds.includes(item.id)} onChange={event => {
            const checked = event.target.checked;
            setLinkedIds(previous => checked ? [...previous, item.id] : previous.filter(id => id !== item.id));
          }} /> {item.title}</label>) : <p>可先在「旅程總覽」下方的「跨境物品清單」新增商品，再回來連結。</p>}
        </fieldset>
        <div className="receipt-editor">
          <h3>單據影像（選填）</h3>
          <p>支援 JPEG、PNG、WebP；原圖不超過 15 MB。圖片會在本機縮小轉為 JPEG，請確認文字仍可辨識。影像包含在未加密備份中。是否可理賠須向保險公司確認。</p>
          <label>選擇單據圖片<input type="file" accept="image/jpeg,image/png,image/webp" onChange={event => { void chooseImage(event.target.files?.[0]); event.target.value = ''; }} /></label>
          {imageBusy && <p role="status">正在處理圖片…</p>}
          {imageError && <p role="alert">{imageError}</p>}
          {receiptImage && <div><img src={receiptImage} alt={`${draft.title.trim() || '這筆支出'} 的單據影像`} /><button type="button" onClick={resetImage}>移除這張單據</button></div>}
          {!receiptImage && editing?.receiptImage && <p>儲存後將移除此單據影像。</p>}
        </div>
      </details>

      {error && <p role="alert" className="sheet-error">{error}</p>}
      <div className="sheet-actions">
        {editing && <button type="button" className="sheet-delete" aria-label={`刪除 ${editing.title}`} onClick={() => onDelete(editing)}>刪除</button>}
        <button type="button" className="sheet-save" disabled={imageBusy} onClick={save}>{editing ? '儲存修改' : '記下這筆'}</button>
      </div>
    </div>
  </dialog>;
}
