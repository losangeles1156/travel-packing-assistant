import React, { useEffect, useRef } from 'react';
import { checkCounts, relativeDay, type CheckAction, type CheckItem, type Checkpoint, type CheckpointId } from '../../domain/checkpoints';
import type { CrossBorderItem } from '../../domain/expenses';
import { dotDate, StationBadge, StatusMark, statusLabels } from './RouteMarks';

export default function CheckpointView({ checkpoint, prev, next, today, note, related, children, onBack, onOpen, onAction, onIntent }: {
  checkpoint: Checkpoint;
  prev?: Checkpoint;
  next?: Checkpoint;
  today: string;
  note?: React.ReactNode;
  related?: { label: string; run: () => void }[];
  children?: React.ReactNode;
  onBack: () => void;
  onOpen: (id: CheckpointId) => void;
  onAction: (action: Exclude<CheckAction, { kind: 'intent' }>) => void;
  onIntent: (itemId: string, intent: CrossBorderItem['intent']) => void;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => { headingRef.current?.focus(); window.scrollTo({ top: 0 }); }, [checkpoint.id]);
  const counts = checkCounts(checkpoint.items);
  const when = checkpoint.passed ? `已通過・${dotDate(checkpoint.passedOn)}` : checkpoint.dueOn ? `${relativeDay(checkpoint.dueOn, today)}・${dotDate(checkpoint.dueOn)}` : '出發前';

  const button = (item: CheckItem) => {
    const action = item.action;
    if (!action) return null;
    if (action.kind === 'intent') return <div className="rt-item-actions">{action.choices.map((choice, index) =>
      <button type="button" key={choice.intent} className={index === 0 ? 'rt-primary' : 'rt-secondary'} aria-label={`${item.title}：${choice.label}`} onClick={() => onIntent(action.itemId, choice.intent)}>{choice.label}</button>)}</div>;
    return <div className="rt-item-actions"><button type="button" className={item.status === 'ready' || item.status === 'na' ? 'rt-link' : 'rt-primary'} aria-label={`${item.title}：${action.label}`} onClick={() => onAction(action)}>{action.label}</button></div>;
  };

  return <section className="rt-checkpoint" aria-labelledby="rt-checkpoint-title">
    <div className="rt-checkpoint-top">
      <button type="button" className="rt-back" aria-label="回到路線" onClick={onBack}>
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M15 6l-6 6 6 6" /></svg>
      </button>
      <p>CHECKPOINT {checkpoint.no} / 06</p>
    </div>

    <div className="rt-sign">
      <StationBadge no={checkpoint.no} />
      <h2 id="rt-checkpoint-title" ref={headingRef} tabIndex={-1}>{checkpoint.name}</h2>
      <p className="rt-sign-en">{checkpoint.en}</p>
      <div className="rt-sign-line" aria-hidden="true"><span /></div>
      <div className="rt-sign-neighbours">
        {prev ? <button type="button" onClick={() => onOpen(prev.id)}>← T{prev.no} {prev.name}</button> : <span />}
        {next ? <button type="button" onClick={() => onOpen(next.id)}>T{next.no} {next.name} →</button> : <span />}
      </div>
      <p className="rt-sign-when">{when}</p>
    </div>

    <div className="rt-counts" role="status" aria-live="polite">
      {(['risk', 'attention', 'ready'] as const).map(status => <div key={status} data-status={status} data-zero={counts[status] === 0 || undefined}>
        <strong>{counts[status]}</strong><span><StatusMark status={status} size={12} />{statusLabels[status]}</span>
      </div>)}
    </div>

    <ul className="rt-items">{checkpoint.items.map(item => <li key={item.id} data-status={item.status}>
      <StatusMark status={item.status} size={20} />
      <div>
        <div className="rt-item-head"><h3>{item.title}</h3><span className="rt-status" data-status={item.status}>{statusLabels[item.status]}</span></div>
        <p>{item.line}</p>
        {button(item)}
      </div>
    </li>)}</ul>
    {related && related.length > 0 && <div className="rt-related" role="group" aria-label="相關頁面">{related.map(link => <button type="button" key={link.label} onClick={link.run}>{link.label} →</button>)}</div>}
    {note && <p className="rt-note">{note}</p>}
    {children && <div className="rt-details">{children}</div>}
  </section>;
}
