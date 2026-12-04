import React from 'react';
import type { CheckStatus } from '../../domain/checkpoints';

export const statusLabels: Record<CheckStatus, string> = { ready: '就緒', attention: '需留意', risk: '有風險', na: '不適用', later: '未開始' };

const shapes: Record<CheckStatus, { shape: string; mark: string }> = {
  ready: { shape: 'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20z', mark: 'M7.5 12.5l3 3 6-6.5' },
  attention: { shape: 'M12 2.5l10 18H2z', mark: 'M12 9v5 M12 17.2v.1' },
  risk: { shape: 'M8 2h8l6 6v8l-6 6H8l-6-6V8z', mark: 'M12 7v6.5 M12 16.8v.2' },
  na: { shape: 'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20z', mark: 'M7.5 12h9' },
  later: { shape: 'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20z', mark: 'M7.5 12h9' },
};

/** A status is always a shape plus words: circle-tick ready, triangle attention, octagon risk, circle-dash n/a. */
export function StatusMark({ status, size = 16 }: { status: CheckStatus; size?: number }) {
  return <svg className="rt-mark" data-status={status} aria-hidden="true" width={size} height={size} viewBox="0 0 24 24">
    <path d={shapes[status].shape} />
    <path d={shapes[status].mark} fill="none" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>;
}

export function StatusText({ status, count }: { status: CheckStatus; count?: number }) {
  return <span className="rt-status" data-status={status}><StatusMark status={status} size={15} />{statusLabels[status]}{count ? ` ${count}` : ''}</span>;
}

/** Station number plate, after the numbering signs at Japanese stations. */
export function StationBadge({ no, variant = 'normal' }: { no: string; variant?: 'normal' | 'current' | 'later' }) {
  return <span className="rt-badge" data-variant={variant} aria-hidden="true"><span>T</span><strong>{no}</strong></span>;
}

/** The stamp a passed checkpoint gets; `date` as 11.28. */
export function PassStamp({ text = '通過', date }: { text?: string; date?: string }) {
  return <span className="rt-stamp" aria-hidden="true"><span>{text}</span>{date && <small>{date}</small>}</span>;
}

export const dotDate = (date: string) => date ? date.slice(5).replace('-', '.') : '';
