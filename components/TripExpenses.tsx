import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CROSS_BORDER_ITEM_LIMIT, crossBorderItemFromExpense, expenseCategoryLabels, expenseTotals, groupExpensesByDate, paymentLabels, isExpense, linkExpenseItems, localToday, mayCarryHome, sumInTwd, tripDay, type Expense, type CrossBorderItem } from '../domain/expenses';
import { expenseReturnCategories, prohibitedReturnCategories } from '../domain/returnItems';
import { prepareReceiptImage } from '../services/receiptImage';
import ExpenseExchange from './ExpenseExchange';
import ReceiptTextImport from './ReceiptTextImport';
import type { ReceiptRequest } from '../domain/receiptText';
import type { ExchangeRate } from '../domain/expenses';
import type { TripDisruption } from '../domain/tripDisruptions';

const categories = expenseCategoryLabels;
const weekdays = '日一二三四五六';
const empty = ():Omit<Expense,'id'> => ({title:'',amount:'',currency:'TWD',date:'',category:'other',payment:'unknown',disruptionId:'',receipt:'unknown',note:''});
type RiskAlert = {expenseId:string;labels:string[];category:CrossBorderItem['category']};
export type OpenRequest = {id:number;mode:'manual'|'receipt';text?:string};
export default function TripExpenses({expenses,items,disruptions,rates,onRatesChange,onChange,defaultDestination,checkoutRequest=0,openRequest,onOpenRequestHandled,trip={start:'',end:''}}:{key?:string;checkoutRequest?:number;openRequest?:OpenRequest|null;onOpenRequestHandled?:()=>void;trip?:{start:string;end:string};expenses:Expense[];items:CrossBorderItem[];disruptions:TripDisruption[];rates:ExchangeRate[];defaultDestination:CrossBorderItem['destination'];onRatesChange:(rates:ExchangeRate[])=>void;onChange:(next:Expense[],items:CrossBorderItem[])=>void}) {
 const [open,setOpen]=useState(false),[editing,setEditing]=useState(''),[draft,setDraft]=useState(empty),[notice,setNotice]=useState('');
 const [riskAlert,setRiskAlert]=useState<RiskAlert|null>(null);
 const today=localToday();
 // The prefilled date is a guess, so a pasted receipt may replace it until the user edits the field.
 const [dateIsDefault,setDateIsDefault]=useState(false);
 const dayLabel=(date:string)=>{ if(!date) return '日期未記錄'; const day=new Date(`${date}T00:00:00Z`), n=tripDay(date,trip); return `${n ? `第 ${n} 天・` : ''}${day.getUTCMonth()+1}/${day.getUTCDate()}（週${weekdays[day.getUTCDay()]}）`; };
 const riskAlertRef=useRef<HTMLDivElement>(null);
 const [receiptImage,setReceiptImage]=useState<string|undefined>(undefined), [imageBusy,setImageBusy]=useState(false), [imageError,setImageError]=useState('');
 const imageRequest=useRef(0);
 const resetImage=()=>{imageRequest.current++;setReceiptImage(undefined);setImageBusy(false);setImageError('');};
 const chooseImage=async(file:File|undefined)=>{if(!file)return;const request=++imageRequest.current;setImageBusy(true);setImageError('');try{const image=await prepareReceiptImage(file);if(request===imageRequest.current)setReceiptImage(image);}catch(error){if(request===imageRequest.current)setImageError(error instanceof Error?error.message:'無法處理圖片。');}finally{if(request===imageRequest.current)setImageBusy(false);}};
 const [selectedItems,setSelectedItems]=useState<string[]>([]);
 const openNew = (category:Expense['category']='other')=>{
   resetImage();setDraft({...empty(),category,date:tripDay(today,trip) ? today : ''});setDateIsDefault(!!tripDay(today,trip));setSelectedItems([]);setEditing('');setOpen(true);setNotice('');setReceiptSeed(null);
 };
 const [receiptSeed,setReceiptSeed]=useState<ReceiptRequest|null>(null);
 const startReceipt=(seed:ReceiptRequest)=>{openNew('shopping');setReceiptSeed(seed);};
 useEffect(()=>{
   if (!openRequest) return;
   if (openRequest.mode==='receipt') startReceipt({id:openRequest.id,text:openRequest.text ?? ''});
   else { openNew(); requestAnimationFrame(()=>document.querySelector('.trip-expenses .trip-document-editor')?.scrollIntoView({behavior:'smooth',block:'start'})); }
   onOpenRequestHandled?.();
 },[openRequest?.id]);
 const lastCheckout = useRef(checkoutRequest);
 useEffect(()=>{
   if (checkoutRequest === lastCheckout.current) return;
   lastCheckout.current = checkoutRequest;
   if (!open) openNew('shopping');
 },[checkoutRequest]);
 const linked = useMemo(()=>{
   const groups = new Map<string,CrossBorderItem[]>();
   for (const item of items) {
     if (!item.expenseId) continue;
     const group = groups.get(item.expenseId) ?? [];
     group.push(item);
     groups.set(item.expenseId,group);
   }
   return groups;
 },[items]);
 const riskExpense = riskAlert && !open && !linked.has(riskAlert.expenseId) ? expenses.find(item=>item.id===riskAlert.expenseId) : undefined;
 useEffect(()=>{ if (riskExpense) riskAlertRef.current?.focus(); },[riskExpense?.id]);
 const resolveRisk=(expense:Expense,intent:'local'|'undecided')=>{
   if (!riskAlert) return;
   if (items.length>=CROSS_BORDER_ITEM_LIMIT) { setNotice('跨境物品清單已達上限。'); return; }
   onChange(expenses,[...items,crossBorderItemFromExpense(expense,defaultDestination,riskAlert.category,intent)]);
   setRiskAlert(null);
   setNotice(intent==='local' ? `已記下「${expense.title}」會在當地吃完，不列入入境檢核。` : `已將「${expense.title}」加入跨境物品檢核，可在本頁下方「跨境物品清單」確認。`);
 };
 const set=(key:keyof Omit<Expense,'id'>,value:string)=>setDraft(previous=>({...previous,[key]:value}));
 const save=()=>{if(!editing && expenses.length>=2000){setNotice('每趟旅程最多記錄 2,000 筆支出。');return;}if(imageBusy){setNotice('圖片仍在處理，請稍候。');return;}const {returnItem: _oldReturnItem, receiptImage: _oldReceiptImage, ...base}=draft;const entry={...base,...(receiptImage?{receiptImage}:{}),title:draft.title.trim(),currency:draft.currency.trim().toUpperCase(),note:draft.note.trim(),id:editing || globalThis.crypto?.randomUUID?.() || `expense-${Date.now()}-${Math.random().toString(36).slice(2)}`};if(!isExpense(entry)){setNotice('請確認名稱、金額（最多兩位小數）、三碼幣別與日期。');return;}const nextItems=linkExpenseItems(items,entry.id,selectedItems);const risks=mayCarryHome(entry) ? expenseReturnCategories(entry).filter(risk=>prohibitedReturnCategories.has(risk.id)) : [];onChange(editing ? expenses.map(item=>item.id===editing?entry:item):[...expenses,entry],nextItems);setRiskAlert(risks.length && !nextItems.some(item=>item.expenseId===entry.id) ? {expenseId:entry.id,labels:risks.map(risk=>risk.label),category:risks[0].id as CrossBorderItem['category']} : null);setOpen(false);setEditing('');setDraft(empty());setSelectedItems([]);resetImage();setNotice('已更新支出，請等待本機儲存完成。');};
 return <section className="trip-documents trip-expenses" aria-label="支出明細"><div className="trip-documents-heading"><div><h2>支出明細</h2><p>依旅程天數排列；點「編輯」可修改或補上單據。</p></div></div>
 {expenses.length ? <><div className="expense-totals" aria-label="各幣別支出合計">{expenseTotals(expenses).map(total=><div key={total.currency}><span>{total.currency}</span><strong>{total.amount}</strong></div>)}</div><p className="expense-caption">各幣別原幣合計；新臺幣換算依你在下方記錄的匯率。</p>{groupExpensesByDate(expenses).map(group=>{const subtotal=sumInTwd(group.items,rates).twd;return <section className="expense-day" key={group.date||'undated'}><h4>{dayLabel(group.date)}{subtotal!==null && <span>約 NT${Math.round(Number(subtotal)).toLocaleString('zh-TW')}</span>}</h4><div className="trip-document-list">{group.items.map(item=>{const event=disruptions.find(d=>d.id===item.disruptionId);return <article className="trip-document-card" key={item.id}><div><span className="trip-document-type">{categories[item.category]}</span><h3>{item.title}</h3><p>{item.currency} {item.amount}{item.payment && item.payment!=='unknown' ? ` · ${paymentLabels[item.payment]}` : ''}</p>{item.disruptionId && <p>關聯變動：{event ? `${event.original.title} · ${event.type==='cancelled'?'取消':event.type==='rescheduled'?'改期':'延誤'}` : '原變動紀錄已刪除，請重新確認'}</p>}<p>單據：{item.receipt==='kept'?'已保留':item.receipt==='needed'?'待保留':'未記錄'}</p>{item.note && <p>{item.note}</p>}{item.receiptImage && <details className="receipt-preview"><summary>查看單據影像</summary><img src={item.receiptImage} alt={`${item.title} 的單據影像`} loading="lazy" /></details>}{linked.has(item.id) && <p>連結物品：{linked.get(item.id)?.map(product=>product.title).join('、')}</p>}</div><div className="trip-document-actions"><button type="button" aria-label={`編輯 ${item.title}`} onClick={()=>{setDraft({...item});setDateIsDefault(false);resetImage();setReceiptImage(item.receiptImage);setSelectedItems(linked.get(item.id)?.map(product=>product.id) ?? []);setEditing(item.id);setOpen(true);setNotice('');}}>編輯</button><button type="button" aria-label={`刪除 ${item.title}`} onClick={()=>{if(window.confirm('確定刪除這筆支出及其單據影像？已連結的跨境物品會保留。')){onChange(expenses.filter(e=>e.id!==item.id),linkExpenseItems(items,item.id,[]));if(editing===item.id){setOpen(false);setEditing('');setDraft(empty());}setNotice('已刪除支出，請等待本機儲存完成。');}}}>刪除</button></div></article>})}</div></section>;})}</> : <p className="trip-documents-empty">還沒有支出。按上方「＋ 新增支出」或「拍收據記帳」開始記帳。</p>}
 <ExpenseExchange expenses={expenses} rates={rates} onChange={onRatesChange} />
 {open && <div className="trip-document-editor"><h3>{editing?'編輯支出':'新增支出'}</h3><ReceiptTextImport key={`${editing || 'new'}-${receiptSeed?.id ?? 0}`} seed={receiptSeed} form={{title:draft.title,amount:draft.amount,currency:draft.currency,date:dateIsDefault ? '' : draft.date,note:draft.note,category:draft.category,payment:draft.payment ?? 'unknown'}} onApply={next=>{if(next.date)setDateIsDefault(false);setDraft(previous=>({...previous,...next,date:next.date || previous.date,category:next.category as Expense['category'],payment:next.payment as Expense['payment']}));}} /><div className="trip-document-fields"><label>支出名稱<input value={draft.title} maxLength={200} onChange={e=>set('title',e.target.value)} /></label><label>金額<input value={draft.amount} inputMode="decimal" placeholder="例如 1250 或 12.50" onChange={e=>set('amount',e.target.value)} /></label><label>幣別（三碼）<input value={draft.currency} maxLength={3} placeholder="例如 TWD、JPY" onChange={e=>set('currency',e.target.value.toUpperCase())} /></label><label>日期（選填）<input type="date" value={draft.date} onChange={e=>{set('date',e.target.value);setDateIsDefault(false);}} /></label><label>分類<select value={draft.category} onChange={e=>set('category',e.target.value)}>{Object.entries(categories).map(([key,label])=><option value={key} key={key}>{label}</option>)}</select></label><label>付款方式<select value={draft.payment ?? 'unknown'} onChange={e=>set('payment',e.target.value)}>{Object.entries(paymentLabels).map(([key,label])=><option value={key} key={key}>{label}</option>)}</select></label><label>關聯航班變動（選填）<select value={draft.disruptionId} onChange={e=>set('disruptionId',e.target.value)}><option value="">不關聯</option>{draft.disruptionId && !disruptions.some(d=>d.id===draft.disruptionId) && <option value={draft.disruptionId}>原變動紀錄已刪除</option>}{disruptions.map(event=><option key={event.id} value={event.id}>{event.original.title} · {event.type==='cancelled'?'取消':event.type==='rescheduled'?'改期':'延誤'} · {event.newDate||'日期未確認'}</option>)}</select></label><label>單據狀態<select value={draft.receipt} onChange={e=>set('receipt',e.target.value)}><option value="unknown">未記錄</option><option value="needed">待保留</option><option value="kept">已保留</option></select></label><label>備註（選填）<textarea value={draft.note} maxLength={500} onChange={e=>set('note',e.target.value)} /></label></div><fieldset className="return-item-fields"><legend>連結這筆支出的物品</legend>
 {items.some(item=>!item.expenseId || item.expenseId===editing) ? items.filter(item=>!item.expenseId || item.expenseId===editing).map(item=>
   <label className="return-toggle" key={item.id}><input type="checkbox" checked={selectedItems.includes(item.id)} onChange={e=>{
     const checked = e.target.checked;
     setSelectedItems(previous=>checked ? [...previous,item.id] : previous.filter(id=>id!==item.id));
   }} /> {item.title}</label>
 ) : <p>可先在本頁下方「跨境物品清單」新增商品，再回來連結。</p>}
 </fieldset><div className="receipt-editor"><h4>單據影像（選填）</h4><p>支援 JPEG、PNG、WebP；原圖不超過 15 MB。圖片會在本機縮小轉為 JPEG，請確認文字仍可辨識。影像包含在未加密備份中。</p><label>選擇單據圖片<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{void chooseImage(e.target.files?.[0]);e.target.value='';}} /></label>{imageBusy && <p role="status">正在處理圖片…</p>}{imageError && <p role="alert">{imageError}</p>}{receiptImage && <div><img src={receiptImage} alt="待儲存的單據預覽" /><button type="button" onClick={resetImage}>移除這張單據</button></div>}{!receiptImage && draft.receiptImage && <p>儲存後將移除此單據影像。</p>}</div><p>單據狀態由你自行設定；是否可理賠須向保險公司確認。</p><div className="trip-document-add"><button type="button" disabled={imageBusy} onClick={save}>儲存支出</button><button type="button" onClick={()=>{resetImage();setOpen(false);setNotice('');}}>取消</button></div></div>}
 {riskExpense && riskAlert && <div ref={riskAlertRef} tabIndex={-1} className="cb-prohibited-banner expense-risk-alert" aria-labelledby="expense-risk-title"><i className="fa-solid fa-triangle-exclamation" aria-hidden="true" /><div>
   <strong id="expense-risk-title">「{riskExpense.title}」可能含有不能帶回台灣的品項</strong>
   <p className="cb-risk-tags">{riskAlert.labels.map(label=><span key={label} className="cb-risk-tag cb-risk-danger">{label}</span>)}</p>
   <p>新鮮蔬果、肉類及肉製品通常禁止帶入台灣。請在當地吃完，或確認可以攜帶後再帶回。</p>
   <div className="expense-risk-actions"><button type="button" onClick={()=>resolveRisk(riskExpense,'local')}>會在當地吃完</button><button type="button" onClick={()=>resolveRisk(riskExpense,'undecided')}>加入跨境檢核</button><button type="button" onClick={()=>setRiskAlert(null)}>稍後再說</button></div>
 </div></div>}
 {notice && <p role="status" className="trip-document-notice">{notice}</p>}</section>;
}
