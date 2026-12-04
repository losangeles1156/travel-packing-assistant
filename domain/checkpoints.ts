import { shoppingTotalInTwd, sumInTwd, type CrossBorderItem, type Expense, type ExchangeRate } from './expenses';
import { goodsDeclarationStatus, suggestReturnCategories, TW_GOODS_DECLARATION_TWD } from './returnItems';
import { tripPhase, wrapUpStatus, type WrapUp } from './wrapUp';
import type { TripDocument } from './tripDocuments';
import type { TripDisruption } from './tripDisruptions';
import type { TransportPlan } from './transportPlan';
import type { TravelProtection } from './travelProtection';

/** The six checkpoints of a trip, in travel order. */
export const CHECKPOINT_IDS = ['prep', 'airport', 'arrival', 'trip', 'customs', 'home'] as const;
export type CheckpointId = typeof CHECKPOINT_IDS[number];
export type CheckStatus = 'ready' | 'attention' | 'risk' | 'na' | 'later';
/** Where an item's button leads: a section of the journey page, the ledger, or a carry decision made in place. */
export type JourneyArea = 'documents' | 'disruptions' | 'transport' | 'protection' | 'checks' | 'emergency' | 'packing' | 'settings';
export type CheckAction =
  | { kind: 'area'; area: JourneyArea; label: string }
  | { kind: 'ledger'; view: 'daily' | 'overview'; label: string }
  | { kind: 'intent'; itemId: string; choices: { intent: CrossBorderItem['intent']; label: string }[] };
export type CheckItem = { id: string; title: string; line: string; status: CheckStatus; action?: CheckAction };
export type Checkpoint = {
  id: CheckpointId; no: string; name: string; en: string; sub: string;
  status: CheckStatus; passed: boolean; passedOn: string; current: boolean; dueOn: string;
  items: CheckItem[];
};

export const checkpointNames: Record<CheckpointId, { name: string; en: string }> = {
  prep: { name: '出發前準備', en: 'BEFORE DEPARTURE' },
  airport: { name: '機場與航班', en: 'AIRPORT & FLIGHT' },
  arrival: { name: '抵達入境', en: 'ARRIVAL' },
  trip: { name: '旅途中', en: 'ON THE ROAD' },
  customs: { name: '回程入境台灣', en: 'RETURN TO TAIWAN' },
  home: { name: '回家後', en: 'BACK HOME' },
};

const dayMs = 86400000;
const addDays = (date: string, days: number) => date ? new Date(Date.parse(`${date}T00:00:00Z`) + days * dayMs).toISOString().slice(0, 10) : '';
const ntd = (amount: string | number) => `NT$${Math.round(Number(amount)).toLocaleString('en-US')}`;
const quarantineKind = (item: CrossBorderItem) => {
  const kinds = new Set<string>([item.category, ...suggestReturnCategories(`${item.title}｜${item.ingredients}`).map(c => c.id)]);
  return kinds.has('animal') ? 'animal' : kinds.has('plant') ? 'plant' : kinds.has('alcohol_tobacco') ? 'alcohol' : null;
};

/** Worst status wins: one risky item makes the checkpoint risky. */
export function overallStatus(items: CheckItem[]): CheckStatus {
  if (items.some(item => item.status === 'risk')) return 'risk';
  if (items.some(item => item.status === 'attention')) return 'attention';
  if (items.some(item => item.status === 'ready')) return 'ready';
  return 'na';
}

export type CheckpointInput = {
  today: string;
  trip: { start: string; end: string };
  documents: TripDocument[];
  disruptions: TripDisruption[];
  transportPlans: TransportPlan[];
  protection?: TravelProtection;
  weights?: { carryActual?: number; carryLimit?: number; checkedActual?: number; checkedLimit?: number };
  idChecked: boolean;
  expenses: Expense[];
  items: CrossBorderItem[];
  rates: ExchangeRate[];
  wrapUp: WrapUp;
  currencyIssues: number;
};

export function buildCheckpoints(input: CheckpointInput): Checkpoint[] {
  const { today, trip, documents, disruptions, transportPlans, protection, weights, expenses, items, rates, wrapUp, currencyIssues } = input;
  const phase = tripPhase(today, trip);
  const flights = documents.filter(doc => doc.kind === 'flight');
  const stays = documents.filter(doc => doc.kind === 'lodging');

  const prep: CheckItem[] = [
    input.idChecked
      ? { id: 'id', title: '證件與入境規定', line: '已確認護照效期與入境規定。', status: 'ready' }
      : { id: 'id', title: '證件與入境規定', line: '還沒確認護照效期與入境規定。', status: 'attention', action: { kind: 'area', area: 'checks', label: '去確認' } },
    !protection || protection.method === 'unknown'
      ? { id: 'net', title: '行動上網', line: '還沒記錄上網方式。', status: 'attention', action: { kind: 'area', area: 'protection', label: '去記錄' } }
      : protection.method === 'esim' && protection.compatibility === 'unsupported'
        ? { id: 'net', title: '行動上網', line: '這支手機不支援 eSIM，要換方案。', status: 'risk', action: { kind: 'area', area: 'protection', label: '查看' } }
        : protection.method === 'esim' && protection.compatibility !== 'supported'
          ? { id: 'net', title: '行動上網', line: '還沒確認手機支援 eSIM。', status: 'attention', action: { kind: 'area', area: 'protection', label: '去確認' } }
          : { id: 'net', title: '行動上網', line: '已記錄上網方式。', status: 'ready' },
    protection?.insurer
      ? { id: 'insurance', title: '旅遊保險', line: `已記錄：${protection.insurer}`, status: 'ready' }
      : { id: 'insurance', title: '旅遊保險', line: '還沒記錄保險公司與聯絡方式。', status: 'attention', action: { kind: 'area', area: 'protection', label: '去記錄' } },
    ...([['carry', '手提行李', weights?.carryActual, weights?.carryLimit], ['checked', '託運行李', weights?.checkedActual, weights?.checkedLimit]] as const).map(([key, label, actual, limit]): CheckItem =>
      actual === undefined || limit === undefined
        ? { id: key, title: label, line: '重量或票券限額還沒填。', status: 'attention', action: { kind: 'area', area: 'packing', label: '去填寫' } }
        : actual > limit
          ? { id: key, title: label, line: `超過限額 ${Number((actual - limit).toFixed(2))} 公斤。`, status: 'risk', action: { kind: 'area', area: 'packing', label: '調整行李' } }
          : { id: key, title: label, line: `${actual} / ${limit} 公斤，在限額內。`, status: 'ready' }),
  ];

  const airport: CheckItem[] = [
    flights.length
      ? { id: 'flight', title: '航班', line: `已記錄 ${flights.length} 筆航班。`, status: 'ready', action: { kind: 'area', area: 'documents', label: '查看' } }
      : { id: 'flight', title: '航班', line: '還沒記錄航班。', status: 'attention', action: { kind: 'area', area: 'documents', label: '新增航班' } },
    stays.length
      ? { id: 'stay', title: '住宿', line: `已記錄 ${stays.length} 筆住宿。`, status: 'ready', action: { kind: 'area', area: 'documents', label: '查看' } }
      : { id: 'stay', title: '住宿', line: '還沒記錄住宿。', status: 'attention', action: { kind: 'area', area: 'documents', label: '新增住宿' } },
    transportPlans.length
      ? { id: 'transfer', title: '機場交通', line: `已安排 ${transportPlans.length} 段交通。`, status: 'ready', action: { kind: 'area', area: 'transport', label: '查看' } }
      : { id: 'transfer', title: '機場交通', line: '還沒安排往返機場的交通。', status: 'attention', action: { kind: 'area', area: 'transport', label: '去安排' } },
    disruptions.length
      ? { id: 'disruption', title: '航班變動', line: `${disruptions.length} 筆航班變動，確認後續交通與住宿。`, status: 'attention', action: { kind: 'area', area: 'disruptions', label: '查看變動' } }
      : { id: 'disruption', title: '航班變動', line: '沒有記錄航班變動。', status: 'ready', action: { kind: 'area', area: 'disruptions', label: '記錄變動' } },
  ];

  const address = stays.some(stay => stay.address.trim());
  const arrival: CheckItem[] = [
    address
      ? { id: 'card', title: '緊急資訊卡', line: '住宿地址、保險與駐外館處電話，離線也能看。', status: 'ready', action: { kind: 'area', area: 'emergency', label: '打開' } }
      : { id: 'card', title: '緊急資訊卡', line: '還缺住宿地址，迷路或叫車時用得到。', status: 'attention', action: { kind: 'area', area: 'emergency', label: '打開' } },
  ];

  const undecided = items.filter(item => item.intent === 'undecided');
  const missing = sumInTwd(expenses, rates).unconverted;
  const tripItems: CheckItem[] = [
    undecided.length
      ? { id: 'undecided', title: '跨境物品', line: `${undecided.length} 件還沒決定要不要帶回。`, status: 'attention', action: { kind: 'ledger', view: 'overview', label: '去決定' } }
      : { id: 'undecided', title: '跨境物品', line: items.length ? '每件物品都已決定。' : '還沒有記錄要帶回的物品。', status: items.length ? 'ready' : 'na' },
    !expenses.length
      ? { id: 'rates', title: '匯率與幣別', line: '還沒有記帳。', status: 'na', action: { kind: 'ledger', view: 'daily', label: '記一筆' } }
      : missing.length || currencyIssues
        ? { id: 'rates', title: '匯率與幣別', line: [missing.length ? `${missing.map(total => total.currency).join('、')} 還沒有匯率` : '', currencyIssues ? `${currencyIssues} 處幣別可能記錯` : ''].filter(Boolean).join('；') + '，總花費因此不準。', status: 'attention', action: { kind: 'ledger', view: 'overview', label: '去修正' } }
        : { id: 'rates', title: '匯率與幣別', line: '每筆支出都能換算成新臺幣。', status: 'ready', action: { kind: 'ledger', view: 'daily', label: '打開帳本' } },
  ];

  const customs: CheckItem[] = [];
  for (const item of items) {
    const kind = quarantineKind(item);
    if (item.intent === 'undecided') {
      customs.push({ id: item.id, title: item.title, line: kind === 'animal' ? '肉製品：帶回要走紅線申報並接受檢疫。' : kind === 'plant' ? '新鮮蔬果或植物：帶回要申報檢疫。' : '還沒決定要不要帶回。', status: kind === 'animal' || kind === 'plant' ? 'risk' : 'attention', action: { kind: 'intent', itemId: item.id, choices: [{ intent: 'carry', label: '會帶回' }, { intent: 'leave', label: '不帶回' }] } });
    } else if (item.intent === 'carry' && (kind === 'animal' || kind === 'plant')) {
      customs.push({ id: item.id, title: item.title, line: '會帶回：入境時走紅線（應申報檯）。', status: 'attention', action: { kind: 'intent', itemId: item.id, choices: [{ intent: 'leave', label: '改成不帶回' }] } });
    } else if (item.intent === 'carry' && kind === 'alcohol') {
      customs.push({ id: item.id, title: item.title, line: item.quantity.trim() ? `${item.quantity.trim()}：確認是否超過免稅數量。` : '數量還沒填，確認是否超過免稅數量。', status: 'attention', action: { kind: 'ledger', view: 'overview', label: '補數量' } });
    }
  }
  const goods = shoppingTotalInTwd(expenses, items, rates);
  if (goods.count) {
    const status = goods.twd === null ? null : goodsDeclarationStatus(goods.twd);
    customs.push(goods.twd === null
      ? { id: 'goods', title: '購物總額', line: '購物還沒換算成新臺幣，無法對照申報門檻。', status: 'attention', action: { kind: 'ledger', view: 'overview', label: '補匯率' } }
      : { id: 'goods', title: '購物總額', line: `約 ${ntd(goods.twd)}／申報門檻 ${ntd(TW_GOODS_DECLARATION_TWD)}`, status: status === 'over' ? 'risk' : status === 'near' ? 'attention' : 'ready', action: { kind: 'ledger', view: 'overview', label: '查看' } });
  }
  if (!customs.length) customs.push({ id: 'nothing', title: '入境申報', line: '目前沒有需要申報的物品。', status: 'ready' });

  const wrap = wrapUpStatus({ expenses, items, rates, disruptions, wrapUp, currencyIssues });
  const home: CheckItem[] = phase === 'after'
    ? [{ id: 'wrap', title: '旅後整理', line: `${wrap.done} / ${wrap.total} 完成`, status: wrap.done === wrap.total ? 'ready' : 'attention' }]
    : [{ id: 'wrap', title: '旅後整理', line: '回家後再處理：補匯率、對帳、理賠與備份。', status: 'later' }];

  const currentIndex = phase === 'before' || phase === 'unknown' ? 0 : today === trip.start ? 1 : phase === 'during' ? 3 : phase === 'return_day' ? 4 : 5;
  const departed = phase === 'during' || phase === 'return_day' || phase === 'after';
  const passedOn: Record<CheckpointId, string> = { prep: trip.start, airport: trip.start, arrival: trip.start, trip: trip.end, customs: trip.end, home: '' };
  const passed: Record<CheckpointId, boolean> = {
    prep: departed, airport: departed && today > trip.start, arrival: departed && today > trip.start,
    trip: phase === 'return_day' || phase === 'after', customs: phase === 'after', home: phase === 'after' && wrap.done === wrap.total,
  };
  const dueOn: Record<CheckpointId, string> = { prep: '', airport: trip.start, arrival: trip.start, trip: addDays(trip.start, 1), customs: trip.end, home: addDays(trip.end, 1) };
  const groups: Record<CheckpointId, CheckItem[]> = { prep, airport, arrival, trip: tripItems, customs, home };
  const subs: Record<CheckpointId, string> = { prep: '證件・上網・保險・行李', airport: '航班・住宿・機場交通', arrival: '緊急資訊卡・當地電話', trip: '跨境物品・匯率', customs: '申報・檢疫・購物總額', home: '對帳・理賠・備份' };

  return CHECKPOINT_IDS.map((id, index) => {
    const list = groups[id];
    const open = list.filter(item => item.status === 'risk' || item.status === 'attention');
    const status = id === 'home' && phase !== 'after' ? 'later' : overallStatus(list);
    return {
      id, no: String(index + 1).padStart(2, '0'), ...checkpointNames[id],
      sub: open.length && !passed[id] ? open.map(item => item.title).slice(0, 2).join('・') + (open.length > 2 ? ` 等 ${open.length} 項` : '') : subs[id],
      status, passed: passed[id], passedOn: passed[id] ? passedOn[id] : '', current: index === currentIndex, dueOn: dueOn[id], items: list,
    };
  });
}

/** How many open items a checkpoint has, by status. */
export function checkCounts(items: CheckItem[]) {
  return { risk: items.filter(item => item.status === 'risk').length, attention: items.filter(item => item.status === 'attention').length, ready: items.filter(item => item.status === 'ready').length };
}

/** 「今天」「明天」「3 天後」, or the date when it is further away or past. */
export function relativeDay(date: string, today: string) {
  if (!date || !today) return '';
  const diff = Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / dayMs);
  if (diff === 0) return '今天';
  if (diff === 1) return '明天';
  if (diff > 1 && diff <= 14) return `${diff} 天後`;
  return date.slice(5).replace('-', '.');
}
