import { tripDay } from '../../domain/expenses';

const weekdays = '日一二三四五六';

export const ntd = (amount: string | number) => `NT$${Math.round(Number(amount)).toLocaleString('zh-TW')}`;
export const money = (currency: string, amount: string) => `${currency} ${Number(amount).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;

export function shortDate(date: string) {
  const day = new Date(`${date}T00:00:00Z`);
  return `${day.getUTCMonth() + 1}/${day.getUTCDate()}`;
}

export function weekday(date: string) {
  return `週${weekdays[new Date(`${date}T00:00:00Z`).getUTCDay()]}`;
}

/** 「第 2 天・11/29（週日）」; dates outside the trip drop the day number. */
export function dayLabel(date: string, trip: { start: string; end: string }) {
  if (!date) return '未指定日期';
  const n = tripDay(date, trip);
  return `${n ? `第 ${n} 天・` : ''}${shortDate(date)}（${weekday(date)}）`;
}
