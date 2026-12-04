import React, { useState } from 'react';
import { verifiedRegulations, regulationCheckedOn, type LaneVerdict } from '../domain/verifiedRegulations';
import type { CheckStatus } from '../domain/checkpoints';
import { Pictogram, type PictogramName } from './route/Pictograms';
import { StatusMark } from './route/RouteMarks';

const icons: Record<string, PictogramName> = { power: 'powerbank', battery: 'battery', liquid: 'liquid', sharp: 'sharp', meat: 'meat', plant: 'plant', medicine: 'medicine' };
const shortNames: Record<string, string> = { power: '行動電源', battery: '電池', liquid: '液體', sharp: '刀剪', meat: '肉品', plant: '蔬果', medicine: '藥品' };
const lanes = [
  { key: 'carry', label: '手提', icon: 'carry' },
  { key: 'checked', label: '託運', icon: 'checked' },
  { key: 'entry', label: '入境', icon: 'entry' },
] as const;
const verdicts: Record<LaneVerdict, { status: CheckStatus; label: string }> = {
  allowed: { status: 'ready', label: '可以' },
  conditional: { status: 'attention', label: '有條件' },
  banned: { status: 'risk', label: '不可' },
  declare: { status: 'risk', label: '須申報' },
  check: { status: 'na', label: '請確認' },
  na: { status: 'na', label: '不適用' },
};

export default function RegulationsTab({ initialQuery = '', onOpenCheckpoint }: { key?: number; initialQuery?: string; onOpenCheckpoint?: (checkpoint: string) => void }) {
  const [query, setQuery] = useState(initialQuery);
  const q = query.trim().toLowerCase();
  const results = verifiedRegulations.filter(entry => !q || [entry.title, entry.summary, ...entry.keywords].some(text => text.toLowerCase().includes(q)));

  return <div className="rules-page">
    <header className="rules-head">
      <p className="rt-eyebrow">RULES &amp; CUSTOMS</p>
      <h2>法規查詢</h2>
      <p className="rules-checked">官方來源核對 {regulationCheckedOn.replaceAll('-', '.')}・非即時資料</p>
    </header>

    <label className="rules-search">
      <span className="sr-only">搜尋物品</span>
      <Pictogram name="search" size={20} />
      <input value={query} onChange={event => setQuery(event.target.value)} placeholder="例如：行動電源、剪刀、藥品" aria-label="搜尋物品" />
      {query && <button type="button" aria-label="清除搜尋" onClick={() => setQuery('')}>×</button>}
    </label>

    <div className="rules-chips" role="group" aria-label="常查的物品">
      {verifiedRegulations.map(entry => <button type="button" key={entry.id} aria-pressed={query === entry.title} onClick={() => setQuery(query === entry.title ? '' : entry.title)}>
        <Pictogram name={icons[entry.id] ?? 'rules'} size={26} /><span>{shortNames[entry.id] ?? entry.title}</span>
      </button>)}
      <button type="button" aria-pressed={!query} onClick={() => setQuery('')}><Pictogram name="all" size={26} /><span>全部</span></button>
    </div>

    <div className="rules-legend" aria-label="怎麼看">
      <div>{lanes.map(lane => <span key={lane.key}><Pictogram name={lane.icon} size={16} />{lane.label}</span>)}</div>
      <div>{(['allowed', 'conditional', 'banned'] as const).map(key => <span key={key}><StatusMark status={verdicts[key].status} size={13} />{verdicts[key].label}</span>)}</div>
    </div>

    <div className="rules-list">{results.length ? results.map(entry => <article key={entry.id} className="rules-card" aria-labelledby={`rule-${entry.id}`}>
      <div className="rules-card-head">
        <span className="rules-icon"><Pictogram name={icons[entry.id] ?? 'rules'} size={28} /></span>
        <div><h3 id={`rule-${entry.id}`}>{entry.title}</h3><p>適用：{entry.scope}</p></div>
      </div>
      {entry.lanes && <ul className="rules-lanes" aria-label={`${entry.title}：手提、託運、入境`}>
        {lanes.map(lane => {
          const [verdict, note] = entry.lanes![lane.key];
          const meta = verdicts[verdict];
          return <li key={lane.key} data-verdict={verdict}>
            <span className="rules-lane-name"><Pictogram name={lane.icon} size={18} />{lane.label}</span>
            <span className="rt-status" data-status={meta.status}><StatusMark status={meta.status} size={14} />{meta.label}</span>
            {verdict !== 'na' && <small>{note}</small>}
          </li>;
        })}
      </ul>}
      {entry.lanes && onOpenCheckpoint && <div className="rt-related" role="group" aria-label={`${entry.title}：在旅程的哪一關`}>
        {(entry.lanes.carry[0] !== 'na' || entry.lanes.checked[0] !== 'na') && <button type="button" onClick={() => onOpenCheckpoint('airport')}>T02 機場與航班 →</button>}
        {entry.lanes.entry[0] !== 'na' && <button type="button" onClick={() => onOpenCheckpoint('customs')}>T05 回程入境台灣 →</button>}
      </div>}
      <details className="rules-more">
        <summary>說明與官方來源</summary>
        <p>{entry.summary}</p>
        <div>{entry.sources.map(source => <a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer">{source.label}</a>)}</div>
      </details>
    </article>) : <p className="rules-empty">沒有相符的資料。請向出發機場、航空公司與入境地主管機關確認。</p>}</div>

    <p className="rt-note">目前只整理台灣與日本的官方來源；出發機場、航線、入境地與物品規格會影響適用條件。沒有搜尋結果不代表可以攜帶。</p>
  </div>;
}
