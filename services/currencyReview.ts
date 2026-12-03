// Entries the traveller confirmed really were paid in TWD, so the currency check stops asking. Device-only, not backed up.
const key = (listId: string) => `tpa_currency_ok_v1_${listId}`;

export function loadConfirmedCurrencies(listId: string | null | undefined): Set<string> {
  if (!listId || typeof window === 'undefined') return new Set();
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(key(listId)) ?? '[]');
    return new Set(Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string').slice(0, 2000) : []);
  } catch { return new Set(); }
}

export function confirmCurrencies(listId: string, ids: string[]) {
  const next = [...new Set([...loadConfirmedCurrencies(listId), ...ids])].slice(-2000);
  try { window.localStorage.setItem(key(listId), JSON.stringify(next)); } catch { /* storage full: the check simply asks again */ }
}
