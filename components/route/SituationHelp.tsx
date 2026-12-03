import React, { useState } from 'react';
import type { JourneyArea } from '../../domain/checkpoints';

type Situation = 'flight' | 'transport' | 'lodging' | 'network' | 'documents_lost' | 'medical';
const situations: { id: Situation; label: string; icon: string; description: string; action: string; area: JourneyArea }[] = [
  { id: 'flight', label: '航班變動', icon: 'M21 15.5l-8-4.5V5.5a1.5 1.5 0 0 0-3 0V11l-8 4.5V17l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-4.5l8 2.5z', description: '記下已確認的延誤或取消，再檢視交通與其他安排。', action: '記錄航班變動', area: 'disruptions' },
  { id: 'transport', label: '交通中斷', icon: 'M6 4h12v12H6z M6 11h12 M9 20l-1-4 M15 20l1-4', description: '查看已記錄的機場交通與聯絡方式，自行確認替代安排。', action: '查看交通安排', area: 'transport' },
  { id: 'lodging', label: '住宿問題', icon: 'M3 18v-7h18v7 M3 14h18 M7 11V8h5v3', description: '先查看住宿地址與聯絡方式，再向住宿方確認。', action: '查看住宿資料', area: 'documents' },
  { id: 'network', label: '網路問題', icon: 'M2 9a15 15 0 0 1 20 0 M5 12.5a10 10 0 0 1 14 0 M8.5 16a5 5 0 0 1 7 0 M12 19.5v.1', description: '查看上網期限、延長方式與備用網路的紀錄。', action: '查看通訊準備', area: 'protection' },
  { id: 'documents_lost', label: '證件遺失', icon: 'M6 3h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z M12 8.5a3 3 0 1 0 0 6a3 3 0 1 0 0-6z M9 18h6', description: '護照遺失請先向當地警察報案並取得報案證明，再聯絡駐外館處補發；信用卡請向發卡銀行掛失，並聯絡保險公司確認理賠。', action: '查看駐外館處電話', area: 'emergency' },
  { id: 'medical', label: '生病就醫', icon: 'M4 8h16v12H4z M9 8V5h6v3 M12 11v6 M9 14h6', description: '向旅館或駐外館處詢問醫院資訊並儘速就醫，同時聯絡保險公司安排後續就醫與理賠。駐外館處無法代墊醫療費用。', action: '查看保險與館處電話', area: 'emergency' },
];

export default function SituationHelp({ onNavigate }: { onNavigate: (area: JourneyArea) => void }) {
  const [situation, setSituation] = useState<Situation | null>(null);
  const selected = situations.find(item => item.id === situation);
  return <section className="rt-help" aria-labelledby="rt-help-title">
    <h3 id="rt-help-title">遇到狀況？</h3>
    <div className="rt-help-grid" role="group" aria-label="選擇遇到的狀況">{situations.map(item =>
      <button type="button" key={item.id} aria-pressed={situation === item.id} onClick={() => setSituation(situation === item.id ? null : item.id)}>
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d={item.icon} /></svg>{item.label}
      </button>)}</div>
    {selected && <div className="rt-help-detail"><p>{selected.description}</p><button type="button" className="rt-link" onClick={() => onNavigate(selected.area)}>{selected.action} →</button></div>}
    <p className="rt-note">不會自動監測航班或交通，請向相關業者確認最新資訊。</p>
  </section>;
}
