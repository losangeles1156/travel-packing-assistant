import React, {useEffect, useMemo, useState} from 'react';
import {compareExpiry, emptyProtection, isTravelProtection, type TravelProtection as Protection} from '../domain/travelProtection';
import type {TripDisruption} from '../domain/tripDisruptions';
import type {CheckStatus} from '../domain/checkpoints';
import Icon from './route/Icon';
import {StatusMark, statusLabels} from './route/RouteMarks';

const methods=[['esim','eSIM'],['sim','實體 SIM'],['roaming','漫遊'],['wifi','Wi-Fi 機']] as const;

export default function TravelProtection({value,disruptions,onChange}:{key?:string;value:Protection|undefined;disruptions:TripDisruption[];onChange:(next:Protection)=>void}) {
  const [draft,setDraft]=useState<Protection>(value ?? emptyProtection());
  const [editing,setEditing]=useState(false);
  const [eventId,setEventId]=useState('');
  const [notice,setNotice]=useState('');
  const current=value ?? emptyProtection();
  const [quick,setQuick]=useState({insurer:current.insurer,insuranceContact:current.insuranceContact});
  useEffect(()=>{setQuick({insurer:current.insurer,insuranceContact:current.insuranceContact});},[current.insurer,current.insuranceContact]);
  const commit=(patch:Partial<Protection>)=>{const next={...current,...patch};if(!isTravelProtection(next))return;onChange(next);setDraft(next);};
  const netStatus:CheckStatus=current.method==='unknown'?'attention':current.method==='esim'&&current.compatibility==='unsupported'?'risk':current.method==='esim'&&current.compatibility==='unknown'?'attention':'ready';
  const insStatus:CheckStatus=current.insurer&&current.insuranceContact?'ready':'attention';
  const event=disruptions.find(d=>d.id===eventId);
  const comparison=useMemo(()=>event?compareExpiry({date:current.expiryDate,time:current.expiryTime,zone:current.expiryZone},{type:event.type,date:event.newDate,time:event.newTime,zone:event.newZone}):'unknown',[event,current.expiryDate,current.expiryTime,current.expiryZone]);
  const set=(key:keyof Protection,content:string)=>setDraft(old=>({...old,[key]:content}));
  const save=()=>{const normalized=Object.fromEntries(Object.entries(draft).map(([k,v])=>[k,String(v).trim()])) as Protection;if(!isTravelProtection(normalized)){setNotice('請確認到期時間、時區及保險日期；結束日不能早於起始日。');return;}onChange(normalized);setDraft(normalized);setQuick({insurer:normalized.insurer,insuranceContact:normalized.insuranceContact});setEditing(false);setNotice('資料已確認，請等待旅程保存完成。');};
  const field=(key:keyof Protection,label:string,type='text')=><label>{label}<input type={type} value={draft[key]} maxLength={1000} onChange={e=>set(key,e.target.value)} /></label>;
  return <section className="trip-documents prep-protection" aria-label="通訊與保險守護"><div className="trip-documents-heading"><div><h2>通訊與保險</h2><p>點選即記錄；完整方案、客服與備援請按「編輯守護資料」。</p></div></div>
    {!editing && <><div className="prep-cards">
      <article className="prep-card" aria-labelledby="prep-net-title">
        <header><Icon name="network" size={28} /><h3 id="prep-net-title">行動上網</h3><span className="prep-card-state" data-status={netStatus}><StatusMark status={netStatus} size={13} />{statusLabels[netStatus]}</span></header>
        <div className="prep-seg" role="group" aria-label="上網方式">{methods.map(([key,label])=><button type="button" key={key} aria-pressed={current.method===key} onClick={()=>commit({method:current.method===key?'unknown':key})}>{label}</button>)}</div>
        {current.method==='esim' && <div className="prep-row"><span>裝置支援 eSIM？</span><div className="prep-seg prep-seg-sm" role="group" aria-label="eSIM 相容性">{([['supported','支援'],['unsupported','不支援']] as const).map(([key,label])=><button type="button" key={key} aria-pressed={current.compatibility===key} onClick={()=>commit({compatibility:current.compatibility===key?'unknown':key})}>{label}</button>)}</div></div>}
        <dl className="prep-facts"><div><dt>到期</dt><dd>{[current.expiryDate,current.expiryTime,current.expiryZone].filter(Boolean).join(' ') || '未記錄'}</dd></div><div><dt>裝置</dt><dd>{current.device || '未記錄'}</dd></div><div><dt>備援</dt><dd>{current.backup || '未記錄'}</dd></div></dl>
        <p className="prep-note">{current.method==='esim' && current.compatibility==='unsupported'?'已記錄裝置不支援 eSIM，請改查實體 SIM、漫遊或其他備援。':current.method==='esim' && current.compatibility==='unknown'?'eSIM 尚未確認適用，請先向裝置或電信業者查證。':'方案內容、訊號及可否加購仍須向供應商確認。'}</p>
      </article>
      <article className="prep-card" aria-labelledby="prep-ins-title">
        <header><Icon name="insurance" size={28} /><h3 id="prep-ins-title">旅遊保險</h3><span className="prep-card-state" data-status={insStatus}><StatusMark status={insStatus} size={13} />{statusLabels[insStatus]}</span></header>
        <div className="prep-inputs">
          <label>保險公司<input value={quick.insurer} maxLength={1000} onChange={e=>setQuick({...quick,insurer:e.target.value})} onBlur={()=>quick.insurer.trim()!==current.insurer && commit({insurer:quick.insurer.trim()})} placeholder="公司名稱" /></label>
          <label>緊急電話<input type="tel" value={quick.insuranceContact} maxLength={1000} onChange={e=>setQuick({...quick,insuranceContact:e.target.value})} onBlur={()=>quick.insuranceContact.trim()!==current.insuranceContact && commit({insuranceContact:quick.insuranceContact.trim()})} placeholder="急難救助專線" /></label>
        </div>
        <dl className="prep-facts"><div><dt>期間</dt><dd>{current.policyStart||current.policyEnd ? `${current.policyStart||'未記錄'} → ${current.policyEnd||'未記錄'}` : '未記錄'}</dd></div><div><dt>條款重點</dt><dd>{current.policyNotes||'未記錄，請查證保單'}</dd></div></dl>
      </article></div>
      <p>航班變動比較的是你記錄的「新出發時間」，不代表實際抵達時間或保障結論。</p><label>選擇已記錄的航班變動<select value={eventId} onChange={e=>setEventId(e.target.value)}><option value="">請選擇</option>{disruptions.map(d=><option key={d.id} value={d.id}>{d.original.title} · {d.type==='cancelled'?'取消':d.type==='rescheduled'?'改期':'延誤'} · {d.newDate||'新日期未確認'}</option>)}</select></label>
      {event && <p role="status">{comparison==='unknown'?'無法比較：需有已確認的方案到期日期、時間、時區及非取消航班的新出發日期、時間、時區；夏令時間模糊時也須確認。':comparison==='at_or_before'?'已記錄的上網方案到期時間不晚於新出發時間；請先向供應商確認延長或備援。':'已記錄的方案到期時間晚於新出發時間；仍需確認實際抵達、延誤及有效範圍。'}</p>}
      <p>保障與理賠以保單及保險公司確認為準；系統不保證網路可用。資料保存在本機，備份未加密。</p><div className="trip-document-add"><button type="button" onClick={()=>{setDraft({...current});setQuick({insurer:current.insurer,insuranceContact:current.insuranceContact});setEditing(true);setNotice('');}}>編輯守護資料</button></div></>}
    {editing && <div className="trip-document-editor"><h3>確認通訊與保險資料</h3><p>請依供應商及保單資料填寫；未知可留白。不要輸入付款資料、護照號碼或密碼。</p><div className="trip-document-fields">
      {field('device','裝置型號')}
      <label>eSIM 相容性<select value={draft.compatibility} onChange={e=>set('compatibility',e.target.value)}><option value="unknown">尚未確認</option><option value="supported">已確認支援</option><option value="unsupported">已確認不支援</option></select></label>
      {field('need','上網需求')}
      <label>上網方式<select value={draft.method} onChange={e=>set('method',e.target.value)}><option value="unknown">尚未確認</option><option value="esim">eSIM</option><option value="sim">實體 SIM</option><option value="roaming">漫遊</option><option value="wifi">Wi-Fi 分享器</option><option value="other">其他</option></select></label>
      {field('region','方案適用地區')}{field('dataAllowance','流量與超量限制')}
      <label>啟用計時方式<select value={draft.activation} onChange={e=>set('activation',e.target.value)}><option value="unknown">尚未確認</option><option value="installation">安裝後</option><option value="first_connection">首次連線後</option><option value="fixed_date">指定日期</option><option value="other">其他，請向供應商確認</option></select></label>
      {field('expiryDate','已確認到期日期','date')}{field('expiryTime','已確認到期時間','time')}{field('expiryZone','到期時區（例如 Asia/Tokyo）')}{field('extension','加購或延長方式')}{field('networkContact','網路供應商聯絡方式')}{field('backup','網路與離線聯絡備援')}
      {field('insurer','保險公司')}{field('policyStart','保險開始日期','date')}{field('policyEnd','保險結束日期','date')}{field('insuranceContact','保險公司聯絡方式')}{field('policyNotes','已確認的條款重點')}{field('incidentSteps','事故通報與單據準備')}
      </div><div className="trip-document-add"><button type="button" onClick={save}>確認守護資料</button><button type="button" onClick={()=>{setDraft({...current});setEditing(false);setNotice('');}}>取消</button></div></div>}
    {notice && <p role="status" className="trip-document-notice">{notice}</p>}
  </section>;
}
