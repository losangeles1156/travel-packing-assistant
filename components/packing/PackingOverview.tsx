import React, { useState } from 'react';
import { ItemCategory, LuggageRule, type PackingItem } from '../../types';
import { verifiedRegulations, type LaneVerdict } from '../../domain/verifiedRegulations';
import Icon, { type IconName } from '../route/Icon';
import { StatusMark } from '../route/RouteMarks';
import type { CheckStatus } from '../../domain/checkpoints';

type Weights = { carryActual?: number; carryLimit?: number; checkedActual?: number; checkedLimit?: number } | undefined;

export const categoryIcons: Record<ItemCategory, IconName> = {
  [ItemCategory.ELECTRONICS]: 'plug', [ItemCategory.CLOTHES]: 'shirt', [ItemCategory.TOILETRIES]: 'toiletry', [ItemCategory.LIFESTYLE]: 'umbrella', [ItemCategory.MISC]: 'box',
};
const shortCategory: Record<ItemCategory, string> = {
  [ItemCategory.ELECTRONICS]: '3C', [ItemCategory.CLOTHES]: '衣物', [ItemCategory.TOILETRIES]: '盥洗', [ItemCategory.LIFESTYLE]: '生活', [ItemCategory.MISC]: '雜項',
};
const regulationIcons: Record<string, IconName> = { power: 'powerbank', battery: 'battery', liquid: 'liquid', sharp: 'scissors', meat: 'meat', plant: 'plant', medicine: 'medicine' };
const verdicts: Record<LaneVerdict, { status: CheckStatus; label: string }> = {
  allowed: { status: 'ready', label: '可以' }, conditional: { status: 'attention', label: '有條件' }, banned: { status: 'risk', label: '不可' },
  declare: { status: 'risk', label: '須申報' }, check: { status: 'na', label: '請確認' }, na: { status: 'na', label: '不適用' },
};
const laneMeta = [{ key: 'carry', label: '手提', icon: 'carry' }, { key: 'checked', label: '託運', icon: 'checked' }, { key: 'entry', label: '入境', icon: 'shield' }] as const;

export const placeOf = (rule: PackingItem['rule']) => rule === LuggageRule.STRICT_CARRY_ON || rule === LuggageRule.FLEXIBLE_CARRY_ON ? '手提' : '託運';

/** Items in the list that match a verified regulation, with that regulation's per-lane verdicts. */
export function watchedItems(items: PackingItem[]) {
  const found: { item: PackingItem; entry: (typeof verifiedRegulations)[number] }[] = [];
  for (const item of items) {
    const name = item.name.toLowerCase();
    const entry = verifiedRegulations.find(rule => rule.lanes && rule.keywords.some(keyword => name.includes(keyword.toLowerCase())));
    if (entry) found.push({ item, entry });
  }
  return found;
}

function WeightRow({ icon, label, actual, limit }: { icon: IconName; label: string; actual?: number; limit?: number }) {
  const known = actual !== undefined && limit !== undefined && limit > 0;
  const over = known && actual! > limit!;
  const left = known ? Math.round((limit! - actual!) * 10) / 10 : 0;
  return <div className="pk-weight" data-over={over || undefined}>
    <Icon name={icon} size={28} />
    <div>
      <p><b>{label}</b>{known
        ? <span className="pk-num"><strong>{actual}</strong> / {limit} kg<em>{over ? `超重 ${Math.abs(left)}` : `還有 ${left}`}</em></span>
        : <span className="pk-weight-empty">{limit ? `限額 ${limit} kg・尚未秤重` : '尚未填寫'}</span>}</p>
      <div className="pk-meter" role="img" aria-label={known ? `${label} ${actual} 公斤，限額 ${limit} 公斤${over ? `，超重 ${Math.abs(left)} 公斤` : ''}` : `${label}尚未填寫重量`}>
        <span style={{ width: known ? `${Math.min(100, (actual! / limit!) * 100)}%` : '0%' }} />{limit ? <i /> : null}
      </div>
    </div>
  </div>;
}

export default function PackingOverview({ items, destination, duration, routeLabel, weights, onWeightChange, onOpenRules, actions }: {
  items: PackingItem[];
  destination: string;
  duration: number;
  routeLabel: string;
  weights: Weights;
  onOpenRules?: (query: string) => void;
  onWeightChange: (weights: Weights) => void;
  actions?: React.ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  const field = (key: 'carryActual' | 'carryLimit' | 'checkedActual' | 'checkedLimit', label: string) => <label>{label}<span className="pk-input"><input type="number" inputMode="decimal" min="0" max="1000" step="0.1" value={weights?.[key] ?? ''} onChange={event => { const raw = event.target.value; const n = Number(raw); if (raw !== '' && (!Number.isFinite(n) || n < 0 || n > 1000)) return; onWeightChange({ ...weights, [key]: raw === '' ? undefined : n }); }} /><span>kg</span></span></label>;
  const selected = items.filter(item => item.checked && item.quantity > 0);
  const watched = watchedItems(selected);
  return <div className="pk-overview">
    <section className="pk-head" aria-labelledby="pk-title">
      <div>
        <p className="rt-eyebrow">PACKING</p>
        <h2 id="pk-title">行李清單</h2>
        <p className="pk-sub">{destination || '目的地未填'}・{duration} 天・{routeLabel}</p>
      </div>
      <div className="pk-count">
        <p><strong className="pk-num">{selected.length}</strong><span className="pk-num">/ {items.length}</span></p>
        <p>已選入清單</p>
      </div>
    </section>
    {actions && <div className="pk-actions">{actions}</div>}

    <section className="pk-block" aria-labelledby="pk-weight-title">
      <div className="pk-block-head"><h3 id="pk-weight-title">重量與限額</h3><button type="button" className="rt-link" aria-expanded={editing} onClick={() => setEditing(value => !value)}>{editing ? '完成' : '填寫重量'}</button></div>
      {editing && <div className="pk-weight-form">{field('carryActual', '手提目前重量')}{field('carryLimit', '手提限額')}{field('checkedActual', '託運目前重量')}{field('checkedLimit', '託運限額')}<p>限額請看機票或航空公司規定；這裡只做比對。</p></div>}
      <WeightRow icon="carry" label="手提" actual={weights?.carryActual} limit={weights?.carryLimit} />
      <WeightRow icon="checked" label="託運" actual={weights?.checkedActual} limit={weights?.checkedLimit} />
    </section>

    {watched.length > 0 && <section className="pk-block" aria-labelledby="pk-watch-title">
      <div className="pk-block-head"><h3 id="pk-watch-title">要留意的物品・{watched.length}</h3></div>
      <ul className="pk-watch">{watched.map(({ item, entry }) => {
        const lanes = laneMeta.filter(lane => entry.lanes![lane.key][0] !== 'na');
        return <li key={item.id}>
          <div className="pk-watch-top">
            <span className="pk-watch-icon"><Icon name={regulationIcons[entry.id] ?? 'rules'} size={28} tone="line" /></span>
            <div><h4>{item.name}</h4><p>{item.category}・目前放在{placeOf(item.rule)}</p></div>
            {onOpenRules && <button type="button" className="rt-link" aria-label={`查看${entry.title}法規`} onClick={() => onOpenRules(entry.keywords[0])}>法規 →</button>}
          </div>
          <ul className="pk-lanes" data-count={lanes.length} aria-label={`${item.name}：${lanes.map(lane => lane.label).join('、')}`}>{lanes.map(lane => {
            const [verdict, note] = entry.lanes![lane.key];
            const v = verdicts[verdict];
            return <li key={lane.key}>
              <Icon name={lane.icon} size={18} tone="muted" /><span>{lane.label}</span>
              <span className="pk-verdict" data-status={v.status}><StatusMark status={v.status} size={13} />{note && note !== '—' ? note : v.label}</span>
            </li>;
          })}</ul>
        </li>;
      })}</ul>
    </section>}

  </div>;
}

export function PackingCategories({ items, activeCategory, onCategory }: { items: PackingItem[]; activeCategory: ItemCategory | 'ALL'; onCategory: (category: ItemCategory | 'ALL') => void }) {
  const tiles: { id: ItemCategory | 'ALL'; label: string; icon: IconName; count: number }[] = [
    { id: 'ALL', label: '全部', icon: 'grid', count: items.length },
    ...Object.values(ItemCategory).map(category => ({ id: category, label: shortCategory[category], icon: categoryIcons[category], count: items.filter(item => item.category === category).length })),
  ];
  return <div className="pk-cats" role="group" aria-label="選擇分類">{tiles.map(tile =>
    <button type="button" key={tile.id} aria-pressed={activeCategory === tile.id} onClick={() => onCategory(tile.id)}>
      <Icon name={tile.icon} size={26} tone={activeCategory === tile.id ? 'line' : 'ink'} />
      <span>{tile.label}<span className="pk-num">{tile.count}</span></span>
    </button>)}</div>;
}
