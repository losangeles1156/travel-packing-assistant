import React from 'react';
import { checkCounts, relativeDay, type Checkpoint, type CheckpointId } from '../../domain/checkpoints';
import type { TripPhase } from '../../domain/wrapUp';
import { tripLength } from '../../domain/expenses';
import { dotDate, PassStamp, StationBadge, StatusMark, StatusText, statusLabels } from './RouteMarks';

const pad = (n: number) => String(n).padStart(2, '0');

export default function RouteHome({ checkpoints, destination, trip, today, phase, dayOfTrip, children, onOpen, onEmergency }: {
  checkpoints: Checkpoint[];
  destination: string;
  trip: { start: string; end: string };
  today: string;
  phase: TripPhase;
  dayOfTrip: number | null;
  children?: React.ReactNode;
  onOpen: (id: CheckpointId) => void;
  onEmergency: () => void;
}) {
  const currentIndex = Math.max(0, checkpoints.findIndex(cp => cp.current));
  const current = checkpoints[currentIndex];
  const next = checkpoints[currentIndex + 1];
  const length = tripLength(trip);
  const untilStart = trip.start ? Math.round((Date.parse(`${trip.start}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000) : null;
  const home = checkpoints.find(cp => cp.id === 'home');
  const hero = phase === 'before' && untilStart !== null
    ? { big: String(untilStart), small: '天後出發', line: '出發前準備中' }
    : (phase === 'during' || phase === 'return_day') && dayOfTrip
      ? { big: pad(dayOfTrip), small: `/ ${pad(length)}`, line: phase === 'return_day' ? `今天回程・${dotDate(today)}` : `旅途中・${dotDate(today)}` }
      : phase === 'after'
        ? { big: home?.items[0]?.line.split(' ')[0] ?? '', small: '/ 5 整理', line: '旅程已結束・歡迎回家' }
        : { big: '—', small: '', line: '先設定旅程日期' };
  const name = destination || '我的旅程';
  const featured = next ?? current;
  const featuredLabel = next ? `下一關・${relativeDay(next.dueOn, today) || '之後'}` : '目前這一關';
  const featuredCounts = checkCounts(featured.items);
  const featuredCount = featured.status === 'risk' ? featuredCounts.risk : featured.status === 'attention' ? featuredCounts.attention : 0;

  return <div className="route-home">
    <section className="rt-hero" aria-label="目前旅程">
      <div className="rt-hero-main">
        <p className="rt-eyebrow">TRIP　{dotDate(trip.start) || '—'} — {dotDate(trip.end) || '—'}</p>
        <p className="rt-hero-number"><strong>{hero.big}</strong>{hero.small && <span>{hero.small}</span>}</p>
        <p className="rt-hero-line">{hero.line}</p>
      </div>
      <div className="rt-hero-side">
        <button type="button" className="rt-emergency" onClick={onEmergency}>
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 5v14" /><path d="M5 12h14" /></svg>緊急
        </button>
        <h2 className={name.length <= 6 ? 'rt-destination rt-vertical' : 'rt-destination'}>{name}</h2>
      </div>
    </section>
    {children}

    <button type="button" className="rt-next" onClick={() => onOpen(featured.id)}>
      <span className="rt-next-text"><span>{featuredLabel}</span><strong>{featured.name}</strong></span>
      <StatusText status={featured.status} count={featuredCount || undefined} />
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M9 6l6 6-6 6" /></svg>
    </button>

    <section className="rt-route" aria-labelledby="rt-route-title">
      <div className="rt-section-head"><h2 id="rt-route-title">通關路線</h2><span aria-hidden="true" /><p>TRIP LINE</p></div>
      <ol>{checkpoints.map((cp, index) => {
        const counts = checkCounts(cp.items);
        const count = cp.status === 'risk' ? counts.risk : cp.status === 'attention' ? counts.attention : 0;
        const state = cp.passed ? `已通過 ${dotDate(cp.passedOn)}` : `${statusLabels[cp.status]}${count ? ` ${count} 項` : ''}`;
        return <li key={cp.id} data-passed={cp.passed || undefined} data-current={cp.current || undefined} data-ahead={index > currentIndex || undefined}>
          <button type="button" className="rt-station" aria-label={`T${cp.no} ${cp.name}，${state}，${cp.sub}`} onClick={() => onOpen(cp.id)}>
            <span className="rt-rail" aria-hidden="true"><span /><StationBadge no={cp.no} variant={cp.current ? 'current' : cp.status === 'later' ? 'later' : 'normal'} /><span /></span>
            <span className="rt-station-text">
              <span className="rt-station-name">{cp.name}{cp.current && <em>目前位置</em>}</span>
              <span className="rt-station-sub">{cp.sub}</span>
            </span>
            <span className="rt-station-state">{cp.passed ? <PassStamp date={dotDate(cp.passedOn)} /> : <span className="rt-status" data-status={cp.status}><StatusMark status={cp.status} size={15} />{statusLabels[cp.status]}{count ? ` ${count}` : ''}</span>}</span>
          </button>
        </li>;
      })}</ol>
    </section>
  </div>;
}
