import { tripDay, type Expense, type ExchangeRate } from './expenses';

export const countryCurrency: Record<string, string> = { JP: 'JPY', KR: 'KRW', SG: 'SGD', VN: 'VND', TH: 'THB' };

/** Three-letter spellings people type that are not the ISO code. */
export const currencyAliases: Record<string, string> = { YEN: 'JPY', JPN: 'JPY', RMB: 'CNY', NTD: 'TWD', WON: 'KRW', KOR: 'KRW', BHT: 'THB', SGP: 'SGD', VNM: 'VND' };

export type CurrencyFix = { expense: Expense; to: string; reason: 'alias' | 'home' };

/**
 * Entries whose currency is probably wrong: a non-ISO spelling, or TWD on a day spent abroad.
 * The old expense form started every entry in TWD, so yen amounts saved that way never met the JPY rate.
 */
export function suspectedCurrencyFixes(expenses: Expense[], trip: { start: string; end: string }, tripCurrency: string | undefined, accepted: ReadonlySet<string> = new Set()): CurrencyFix[] {
  const fixes: CurrencyFix[] = [];
  for (const expense of expenses) {
    if (accepted.has(expense.id)) continue;
    const alias = currencyAliases[expense.currency];
    if (alias) fixes.push({ expense, to: alias, reason: 'alias' });
    else if (tripCurrency && tripCurrency !== 'TWD' && expense.currency === 'TWD' && tripDay(expense.date, trip) !== null) fixes.push({ expense, to: tripCurrency, reason: 'home' });
  }
  return fixes;
}

export function applyCurrencyFixes(expenses: Expense[], fixes: { id: string; to: string }[]): Expense[] {
  const target = new Map(fixes.map(fix => [fix.id, fix.to]));
  return expenses.map(expense => target.has(expense.id) ? { ...expense, currency: target.get(expense.id)! } : expense);
}

/** 1 ÷ rate, kept to the eight decimals a stored rate allows. */
export function invertRate(rate: string): string | null {
  const value = Number(rate);
  if (!Number.isFinite(value) || value <= 0) return null;
  const inverted = (1 / value).toFixed(8).replace(/0+$/, '').replace(/\.$/, '');
  return /^\d{1,6}(\.\d{1,8})?$/.test(inverted) && /[1-9]/.test(inverted) ? inverted : null;
}

/** A rate written the other way round (1 TWD = 4.8 JPY) while the JPY entries still have no rate into TWD. */
export function reversedRates(expenses: Expense[], rates: ExchangeRate[]): { rate: ExchangeRate; fixed: ExchangeRate }[] {
  const used = new Set(expenses.map(expense => expense.currency));
  return rates.flatMap(rate => {
    if (rate.base !== 'TWD' || !used.has(rate.target) || rates.some(other => other.base === rate.target && other.target === 'TWD')) return [];
    const inverted = invertRate(rate.rate);
    return inverted ? [{ rate, fixed: { base: rate.target, target: 'TWD', rate: inverted, date: rate.date, source: `${rate.source}（由 1 TWD = ${rate.rate} ${rate.target} 換算）`.slice(0, 200) } }] : [];
  });
}

/** Default for a new entry: the trip's most used foreign currency, then the destination's, never TWD by accident. */
export function defaultEntryCurrency(expenses: Expense[], country: string): string {
  const usage = new Map<string, number>();
  for (const expense of expenses) if (expense.currency !== 'TWD') usage.set(expense.currency, (usage.get(expense.currency) ?? 0) + 1);
  const foreign = [...expenses].reverse().map(expense => expense.currency).filter(currency => currency !== 'TWD').sort((a, b) => (usage.get(b) ?? 0) - (usage.get(a) ?? 0))[0];
  return foreign ?? countryCurrency[country] ?? (expenses.length ? expenses[expenses.length - 1].currency : 'TWD');
}
