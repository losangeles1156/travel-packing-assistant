import React from 'react';
import { estimateExchange, shoppingTotalInTwd, type CrossBorderItem, type Expense, type ExchangeRate } from '../../domain/expenses';
import { TW_GOODS_DECLARATION_TWD } from '../../domain/returnItems';

const amount = (value: number) => Math.round(value).toLocaleString('en-US');

/** Shopping that comes home, measured against Taiwan's NT$35,000 declaration threshold. */
export default function DeclareMeter({ expenses, items, rates, tripCurrency, onOpenCustoms }: {
  expenses: Expense[];
  items: CrossBorderItem[];
  rates: ExchangeRate[];
  tripCurrency?: string;
  onOpenCustoms?: () => void;
}) {
  const goods = shoppingTotalInTwd(expenses, items, rates);
  const twd = goods.count === 0 ? 0 : goods.twd === null ? null : Number(goods.twd);
  const share = twd === null ? 0 : Math.min(100, twd / TW_GOODS_DECLARATION_TWD * 100);
  const over = twd !== null && twd > TW_GOODS_DECLARATION_TWD;
  const remaining = twd === null ? null : TW_GOODS_DECLARATION_TWD - twd;
  const rate = tripCurrency && tripCurrency !== 'TWD' ? rates.find(item => item.base === tripCurrency && item.target === 'TWD') : undefined;
  const local = remaining !== null && remaining > 0 && rate ? Number(estimateExchange(remaining.toFixed(2), (1 / Number(rate.rate)).toFixed(8))) : null;
  const label = twd === null ? '購物還沒換算成新臺幣' : `會帶回的購物約 NT$${amount(twd)}，申報門檻 NT$${amount(TW_GOODS_DECLARATION_TWD)}`;

  return <section className="declare-meter" aria-labelledby="declare-title" data-over={over || undefined}>
    <h3 id="declare-title">回台申報門檻</h3>
    <p className="declare-value">
      <strong>{twd === null ? (goods.count ? '未換算' : '0') : amount(twd)}</strong>
      <span>{twd === null && goods.count ? `${goods.missingRates.join('、')} 還沒有匯率` : '約 NT$・會帶回的購物'}</span>
    </p>
    <div className="declare-track" role="img" aria-label={label}><span style={{ width: `${share}%` }} /><i /></div>
    <p className="declare-foot">
      <span>{over ? '已超過門檻：入境要填申報單、走紅線' : remaining === null ? '補上匯率後才能對照門檻' : `還差約 NT$${amount(remaining)}${local !== null ? `（約 ${tripCurrency} ${amount(local)}）` : ''}`}</span>
      <strong>NT${amount(TW_GOODS_DECLARATION_TWD)}</strong>
    </p>
    {onOpenCustoms && <button type="button" className="rt-link declare-link" onClick={onOpenCustoms}>T05 回程入境台灣：決定帶回與申報 →</button>}
  </section>;
}
