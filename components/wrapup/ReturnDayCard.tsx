import React from 'react';
import type { Expense } from '../../domain/expenses';
import type { TripDocument } from '../../domain/tripDocuments';
import Icon from '../route/Icon';

/** The last day of the trip: the flight home and the last few expenses. Customs items sit in the checkpoint above. */
export default function ReturnDayCard({ trip, today, documents, expenses, onOpenLedger, onOpenDocuments }: {
  trip: { start: string; end: string };
  today: string;
  documents: TripDocument[];
  expenses: Expense[];
  onOpenLedger: (view: 'daily' | 'overview') => void;
  onOpenDocuments: () => void;
}) {
  const flight = documents.filter(doc => doc.kind === 'flight' && doc.startDate === trip.end).sort((a, b) => (a.startTime || '99').localeCompare(b.startTime || '99'))[0];
  const todayCount = expenses.filter(expense => expense.date === today).length;

  return <section className="return-day" aria-labelledby="return-day-title">
    <h2 id="return-day-title">回家前最後確認</h2>

    <div className="return-day-row">
      <span className="return-day-icon" aria-hidden="true"><Icon name="plane" size={20} /></span>
      <div>
        <h3>回程航班</h3>
        {flight
          ? <p>{flight.title}{flight.flightNumber ? ` ${flight.flightNumber}` : ''}・{flight.from || '出發地待確認'} → {flight.to || '抵達地待確認'}・當地 {flight.startTime || '時間待確認'}</p>
          : <p>還沒記錄今天的回程航班。</p>}
        <button type="button" className="rt-link" onClick={onOpenDocuments}>{flight ? '查看航班與住宿資料' : '新增回程航班'}</button>
      </div>
    </div>

    <div className="return-day-row">
      <span className="return-day-icon" aria-hidden="true"><Icon name="ledger" size={20} /></span>
      <div>
        <h3>記下最後幾筆花費</h3>
        <p>{todayCount ? `今天已記 ${todayCount} 筆。機場餐飲、最後買的伴手禮也記下來。` : '今天還沒有記帳。機場餐飲、最後買的伴手禮，趁現在記下來。'}</p>
        <button type="button" className="rt-primary" onClick={() => onOpenLedger('daily')}>打開今天的帳頁</button>
      </div>
    </div>
  </section>;
}
