import React, { useState } from 'react';
import Icon, { type IconName } from './Icon';
import type { JourneyArea } from '../../domain/checkpoints';

type Situation = 'flight' | 'transport' | 'lodging' | 'network' | 'documents_lost' | 'medical';
const situations: { id: Situation; label: string; icon: IconName; description: string; action: string; area: JourneyArea }[] = [
  { id: 'flight', label: '航班變動', icon: 'plane', description: '記下已確認的延誤或取消，再檢視交通與其他安排。', action: '記錄航班變動', area: 'disruptions' },
  { id: 'transport', label: '交通中斷', icon: 'train', description: '查看已記錄的機場交通與聯絡方式，自行確認替代安排。', action: '查看交通安排', area: 'transport' },
  { id: 'lodging', label: '住宿問題', icon: 'bed', description: '先查看住宿地址與聯絡方式，再向住宿方確認。', action: '查看住宿資料', area: 'documents' },
  { id: 'network', label: '網路問題', icon: 'network', description: '查看上網期限、延長方式與備用網路的紀錄。', action: '查看通訊準備', area: 'protection' },
  { id: 'documents_lost', label: '證件遺失', icon: 'passport', description: '護照遺失請先向當地警察報案並取得報案證明，再聯絡駐外館處補發；信用卡請向發卡銀行掛失，並聯絡保險公司確認理賠。', action: '查看駐外館處電話', area: 'emergency' },
  { id: 'medical', label: '生病就醫', icon: 'emergency', description: '向旅館或駐外館處詢問醫院資訊並儘速就醫，同時聯絡保險公司安排後續就醫與理賠。駐外館處無法代墊醫療費用。', action: '查看保險與館處電話', area: 'emergency' },
];

export default function SituationHelp({ onNavigate }: { onNavigate: (area: JourneyArea) => void }) {
  const [situation, setSituation] = useState<Situation | null>(null);
  const selected = situations.find(item => item.id === situation);
  return <section className="rt-help" aria-labelledby="rt-help-title">
    <h3 id="rt-help-title">遇到狀況？</h3>
    <div className="rt-help-grid" role="group" aria-label="選擇遇到的狀況">{situations.map(item =>
      <button type="button" key={item.id} aria-pressed={situation === item.id} onClick={() => setSituation(situation === item.id ? null : item.id)}>
        <Icon name={item.icon} size={22} />{item.label}
      </button>)}</div>
    {selected && <div className="rt-help-detail"><p>{selected.description}</p><button type="button" className="rt-link" onClick={() => onNavigate(selected.area)}>{selected.action} →</button></div>}
    <p className="rt-note">不會自動監測航班或交通，請向相關業者確認最新資訊。</p>
  </section>;
}
