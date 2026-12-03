import React, { useEffect, useState, useRef, useCallback } from 'react';
import GeneratorTab from './components/GeneratorTab';
import LedgerTab, { type LedgerContext } from './components/LedgerTab';
import LocalBackup from './components/LocalBackup';
import UpdateNotice from './components/UpdateNotice';
import ReminderExport from './components/ReminderExport';
import RegulationsTab from './components/RegulationsTab';
import AdminDashboardTab from './components/AdminDashboardTab';
import { trackEvent } from './services/analyticsService';
import { CLOUD_FEATURES_ENABLED } from './services/featureFlags';
import type { Expense, CrossBorderItem, ExchangeRate } from './domain/expenses';
import { takeSharedText, type ReceiptRequest } from './domain/receiptText';
import { parseBookingText } from './domain/bookingText';

enum Tab {
  GENERATOR = 'generator',
  REGULATIONS = 'regulations',
  SHOPPING = 'shopping',
  ADMIN = 'admin',
}

function App() {
  const [activeTab, setActiveTab] = useState<Tab>(Tab.GENERATOR);
  const [adminEnabled, setAdminEnabled] = useState(false);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [crossBorderItems, setCrossBorderItems] = useState<CrossBorderItem[]>([]);
  const [exchangeRates, setExchangeRates] = useState<ExchangeRate[]>([]);
  const [tripCountry, setTripCountry] = useState<string>('JP');
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [storageError, setStorageError] = useState('');
  const [storageRevision, setStorageRevision] = useState(0);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [receiptRequest, setReceiptRequest] = useState<ReceiptRequest | null>(null);
  const [bookingRequest, setBookingRequest] = useState<ReceiptRequest | null>(null);
  const [ledgerContext, setLedgerContext] = useState<LedgerContext | null>(null);
  const [ledgerView, setLedgerView] = useState<'daily' | 'overview'>('daily');
  const [journeyRequest, setJourneyRequest] = useState<{ view: 'route' | 'packing'; id: number; checkpoint?: string } | null>(null);
  const [rulesQuery, setRulesQuery] = useState({ q: '', id: 0 });
  const [journeyView, setJourneyView] = useState<'route' | 'packing'>('route');
  const flushRef = useRef<(() => Promise<void>) | null>(null);
  const registerFlush = useCallback((flush: (() => Promise<void>) | null) => { flushRef.current = flush; }, []);
  const flush = async () => { if (flushRef.current) await flushRef.current(); };


  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    const shared = takeSharedText();
    if (!shared) return;
    const request = { id: Date.now(), text: shared };
    let isBooking = false;
    try { isBooking = parseBookingText(shared).length > 0; } catch { /* oversized text falls through to the receipt form, which reports it */ }
    if (isBooking) setBookingRequest(request); else setReceiptRequest(request);
  }, []);

  useEffect(() => {
    trackEvent('app_opened');

    if (typeof window === 'undefined') return;
    if (!CLOUD_FEATURES_ENABLED) return;
    const params = new URLSearchParams(window.location.search);
    const hasAdminParam = params.get('admin') === '1';
    const stored = window.localStorage.getItem('tpa_admin_enabled') === '1';
    const enabled = hasAdminParam || stored;
    setAdminEnabled(enabled);
    if (hasAdminParam) {
      window.localStorage.setItem('tpa_admin_enabled', '1');
      params.delete('admin');
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
    }
  }, []);

  const handleShoppingChange = useCallback((newExpenses: Expense[], newItems: CrossBorderItem[]) => {
    setExpenses(newExpenses);
    setCrossBorderItems(newItems);
  }, []);

  useEffect(() => {
    if (receiptRequest && ledgerContext?.listId) setActiveTab(Tab.SHOPPING);
  }, [receiptRequest, ledgerContext?.listId]);

  // Every page can hand the traveller to a checkpoint or to the rules, so the trip reads as one loop.
  const openCheckpoint = (checkpoint: string) => { setJourneyRequest(previous => ({ view: 'route', checkpoint, id: (previous?.id ?? 0) + 1 })); void handleTabChange(Tab.GENERATOR); };
  const openRules = (q: string) => { setRulesQuery(previous => ({ q, id: previous.id + 1 })); void handleTabChange(Tab.REGULATIONS); };

  const handleTabChange = async (tab: Tab) => {
    try { await flush(); } catch { return; }
    setActiveTab(tab);
    trackEvent('tab_opened', { tab });
  };

  return (
    <div className="app-shell min-h-screen flex flex-col font-sans text-slate-900">
      {/* Offline Banner */}
      {!isOnline && (
        <div className="bg-amber-500 text-white text-center text-xs py-1.5 font-medium no-print">
          <i className="fa-solid fa-wifi mr-1.5"></i>
          離線模式 — 已載入的旅程與清單可在本機使用，官方網站需連線開啟
        </div>
      )}

      {/* Header */}
      <header className="app-header sticky top-0 z-30 no-print">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="app-brand flex items-center gap-3">
            <div><h1>旅程守護</h1><p className="app-build">GUARDIAN・1203.2</p></div>
          </div>
          <button type="button" className="app-tools-toggle" aria-expanded={toolsOpen} aria-controls="travel-tools" onClick={() => setToolsOpen(v => !v)}><i className="fa-solid fa-sliders" aria-hidden="true"></i><span>工具</span></button>
        </div>
      </header>

      <UpdateNotice flush={flush} />
      <div id="travel-tools" className="app-tools" hidden={!toolsOpen}>
        <ReminderExport flush={flush} />
        <div className="max-w-5xl mx-auto px-4 pt-4"><button type="button" className="text-sm underline"
          onClick={async () => {
            try { await flush(); } catch { return; }
            window.location.assign('/api/mobile-update.html');
          }}>檢查手機版更新</button></div>
        <LocalBackup flush={flush} onRestored={() => setStorageRevision(n => n + 1)} onCleared={() => { setAdminEnabled(false); setActiveTab(Tab.GENERATOR); setStorageRevision(n => n + 1); }} />
      </div>
      {storageError && <div role="alert" className="mx-auto p-3 text-red-800 bg-red-100">{storageError}</div>}

      {/* Main Content */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-4 py-6">
        <div className="animate-fade-in-up">
            <div hidden={activeTab !== Tab.GENERATOR}><GeneratorTab key={storageRevision} registerFlush={registerFlush} onStorageError={setStorageError} expenses={expenses} crossBorderItems={crossBorderItems} exchangeRates={exchangeRates} onShoppingChange={handleShoppingChange} onRatesChange={setExchangeRates} onCountryChange={setTripCountry} onNavigateToShopping={view => { setLedgerView(view ?? 'daily'); void handleTabChange(Tab.SHOPPING); }} receiptRequest={receiptRequest} onLedgerContext={setLedgerContext} bookingRequest={bookingRequest} onBookingRequestHandled={() => setBookingRequest(null)} journeyRequest={journeyRequest} onJourneyView={setJourneyView} onOpenRegulations={openRules} /></div>
            {activeTab === Tab.SHOPPING && <LedgerTab key={ledgerContext?.listId ?? 'no-trip'} onOpenCheckpoint={openCheckpoint} initialView={ledgerView} context={ledgerContext} country={tripCountry} expenses={expenses} items={crossBorderItems} rates={exchangeRates} defaultDestination={tripCountry === 'JP' ? 'TW' : 'unknown'} receiptRequest={receiptRequest} onReceiptRequestHandled={() => setReceiptRequest(null)} onExpensesChange={handleShoppingChange} onItemsChange={setCrossBorderItems} onRatesChange={setExchangeRates} onOpenJourney={() => void handleTabChange(Tab.GENERATOR)} />}
            {activeTab === Tab.REGULATIONS && <div className="secondary-screen"><RegulationsTab key={rulesQuery.id} initialQuery={rulesQuery.q} onOpenCheckpoint={openCheckpoint} /></div>}
            {activeTab === Tab.ADMIN && adminEnabled && <AdminDashboardTab />}
        </div>
      </main>

      {/* Bottom Navigation Bar */}
      <nav aria-label="主要導覽" className="app-nav rt-nav fixed bottom-0 left-0 right-0 z-40 no-print pb-safe">
        <div className="rt-nav-inner">
          {([
            { label: '路線', icon: 'M6 4v16 M18 4v16 M6 8h12 M6 16h12', current: activeTab === Tab.GENERATOR && journeyView === 'route', go: () => { setJourneyRequest(previous => ({ view: 'route', id: (previous?.id ?? 0) + 1 })); void handleTabChange(Tab.GENERATOR); } },
            { label: '行李', icon: 'M5 8h14v12H5z M9 8V5h6v3 M5 13h14', current: activeTab === Tab.GENERATOR && journeyView === 'packing', go: () => { setJourneyRequest(previous => ({ view: 'packing', id: (previous?.id ?? 0) + 1 })); void handleTabChange(Tab.GENERATOR); } },
            { label: '消費與申報', icon: 'M4 6h16v12H4z M4 10h16 M8 15h4', current: activeTab === Tab.SHOPPING, go: () => { setLedgerView('daily'); void handleTabChange(Tab.SHOPPING); } },
            { label: '法規', icon: 'M12 4v16 M7 20h10 M5 7h14 M5 7l-3 7a3 3 0 0 0 6 0z M19 7l-3 7a3 3 0 0 0 6 0z', current: activeTab === Tab.REGULATIONS, go: () => openRules('') },
            ...(adminEnabled ? [{ label: '管理', icon: 'M4 20V10 M10 20V4 M16 20v-7 M22 20H2', current: activeTab === Tab.ADMIN, go: () => void handleTabChange(Tab.ADMIN) }] : []),
          ]).map(item => <button type="button" key={item.label} aria-current={item.current ? 'page' : undefined} onClick={item.go}>
            <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d={item.icon} /></svg>
            <span>{item.label}</span>
          </button>)}
        </div>
      </nav>
      <style>{`
        .pb-safe { padding-bottom: env(safe-area-inset-bottom); }
        .mask-linear-fade { -webkit-mask-image: linear-gradient(to right, black 90%, transparent 100%); }
        .scrollbar-hide::-webkit-scrollbar { display: none; }
        .scrollbar-hide { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>
    </div>
  );
}

export default App;
