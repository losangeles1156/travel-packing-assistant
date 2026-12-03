import { expenseTotals, sumInTwd, type CrossBorderItem, type Expense, type ExchangeRate } from './expenses';
import type { TripDisruption } from './tripDisruptions';

export type TripPhase = 'unknown' | 'before' | 'during' | 'return_day' | 'after';

/** Where today falls against the trip's local dates; the last day is the day the traveller flies home. */
export function tripPhase(today: string, trip: { start: string; end: string }): TripPhase {
  if (!trip.start || !trip.end || trip.end < trip.start) return 'unknown';
  if (today < trip.start) return 'before';
  if (today < trip.end) return 'during';
  return today === trip.end ? 'return_day' : 'after';
}

/** What the traveller marked by hand while wrapping up; everything else is worked out from the trip's own data. */
export type WrapUp = { reconciled: string[]; reconcileDone?: boolean; claimDone?: boolean; backedUpAt?: string };
export const emptyWrapUp = (): WrapUp => ({ reconciled: [] });

export function isWrapUp(value: unknown): value is WrapUp {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const v = value as WrapUp;
  return Object.keys(v).every(key => ['reconciled', 'reconcileDone', 'claimDone', 'backedUpAt'].includes(key)) &&
    Array.isArray(v.reconciled) && v.reconciled.length <= 2000 &&
    v.reconciled.every(id => typeof id === 'string' && id.length > 0 && id.length <= 200) &&
    new Set(v.reconciled).size === v.reconciled.length &&
    (v.reconcileDone === undefined || typeof v.reconcileDone === 'boolean') &&
    (v.claimDone === undefined || typeof v.claimDone === 'boolean') &&
    (v.backedUpAt === undefined || (typeof v.backedUpAt === 'string' && Number.isFinite(Date.parse(v.backedUpAt))));
}

export function cardExpenses(expenses: Expense[]) {
  return expenses.filter(expense => expense.payment === 'card');
}

export function toggleReconciled(wrapUp: WrapUp, expenseId: string, checked: boolean): WrapUp {
  const rest = wrapUp.reconciled.filter(id => id !== expenseId);
  return { ...wrapUp, reconciled: checked ? [...rest, expenseId] : rest };
}

/** Status of each wrap-up step. A step with nothing to do counts as done, so it never blocks the summary. */
export function wrapUpStatus({ expenses, items, rates, disruptions, wrapUp, currencyIssues = 0 }: {
  expenses: Expense[]; items: CrossBorderItem[]; rates: ExchangeRate[]; disruptions: TripDisruption[]; wrapUp: WrapUp;
  /** Entries whose currency looks wrong, or rates written the wrong way round: either keeps totals short. */
  currencyIssues?: number;
}) {
  const unconverted = sumInTwd(expenses, rates).unconverted.map(total => total.currency);
  const missing = unconverted.map(currency => ({ currency, count: expenses.filter(expense => expense.currency === currency).length }));
  const undecided = items.filter(item => item.intent === 'undecided').length;
  const disruptionIds = new Set(disruptions.map(event => event.id));
  const related = expenses.filter(expense => expense.disruptionId && disruptionIds.has(expense.disruptionId));
  const cards = cardExpenses(expenses);
  const matched = cards.filter(expense => wrapUp.reconciled.includes(expense.id)).length;
  const steps = {
    rates: { done: missing.length === 0 && currencyIssues === 0, missing, currencyIssues },
    items: { done: undecided === 0, total: items.length, undecided },
    claim: { done: disruptions.length === 0 || !!wrapUp.claimDone, applicable: disruptions.length > 0, disruptions: disruptions.length, related: related.length, receipts: related.filter(expense => expense.receiptImage).length },
    reconcile: { done: cards.length === 0 || matched === cards.length || !!wrapUp.reconcileDone, applicable: cards.length > 0, total: cards.length, matched, totals: expenseTotals(cards) },
    backup: { done: !!wrapUp.backedUpAt, at: wrapUp.backedUpAt ?? '' },
  };
  const done = Object.values(steps).filter(step => step.done).length;
  return { ...steps, done, total: Object.keys(steps).length };
}
