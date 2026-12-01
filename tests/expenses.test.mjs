import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
const source=fs.readFileSync(new URL('../domain/expenses.ts',import.meta.url),'utf8');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {expenseTotals,isExpense}=await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
const entry={id:'one',title:'交通',amount:'0.10',currency:'TWD',date:'',category:'transport',disruptionId:'',receipt:'unknown',note:''};
test('totals are exact and currencies stay separate',()=>assert.deepEqual(expenseTotals([entry,{...entry,amount:'0.20'},{...entry,amount:'12',currency:'JPY'}]),[{currency:'JPY',amount:'12.00'},{currency:'TWD',amount:'0.30'}]));
test('empty dates remain unknown and invalid money and dates fail',()=>{assert.equal(isExpense(entry),true);for(const bad of [{amount:'1.001'},{amount:'1e4'},{amount:'-1'},{date:'2026-02-30'},{currency:'tw'}])assert.equal(isExpense({...entry,...bad}),false);});
const {isExchangeRate,estimateExchange}=await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
test('exchange uses decimal arithmetic with half-up rounding and explicit direction',()=>{assert.equal(estimateExchange('1200.00','0.21'),'252.00');assert.equal(estimateExchange('0.10','0.05'),'0.01');assert.equal(estimateExchange('0.10','0.04'),'0.00');assert.equal(estimateExchange('9999999999.99','0.12345678'),'1234567800.00');assert.throws(()=>estimateExchange('1','0'));});
test('manual exchange requires source, date, positive rate, and two currencies',()=>{const rate={base:'JPY',target:'TWD',rate:'0.21',date:'2026-11-13',source:'銀行'};assert.equal(isExchangeRate(rate),true);for(const bad of [{rate:'0'},{rate:'1e-9'},{rate:'0.000000001'},{source:' '},{date:'2026-02-30'},{target:'JPY'}])assert.equal(isExchangeRate({...rate,...bad}),false);});
const {shoppingTotalInTwd}=await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
test('shopping total converts with the user rate, skips payments whose items all stay abroad, and reports missing rates',()=>{
 const shop={...entry,category:'shopping'};
 const expenses=[{...shop,id:'a',amount:'10000',currency:'JPY'},{...shop,id:'b',amount:'5000',currency:'JPY'},{...shop,id:'c',amount:'300',currency:'TWD'},{...shop,id:'d',amount:'20',currency:'USD'},{...entry,id:'e',amount:'9999',currency:'TWD'}];
 const items=[{id:'i1',title:'草莓',intent:'local',expenseId:'b'},{id:'i2',title:'酒',intent:'carry',expenseId:'a'}];
 const rates=[{base:'JPY',target:'TWD',rate:'0.21',date:'2026-11-25',source:'測試'},{base:'TWD',target:'USD',rate:'0.03',date:'2026-11-25',source:'反向不採用'}];
 assert.deepEqual(shoppingTotalInTwd(expenses,items,rates),{count:3,twd:'2400.00',missingRates:['USD']});assert.equal(shoppingTotalInTwd([{...shop,id:'x',amount:'1',currency:'USD'}],[],[]).twd,null);
});
const {sumInTwd,categoryTotalsInTwd,tripDay,tripLength,groupExpensesByDate,localToday,mayCarryHome}=await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
test('trip ledger totals convert with the user rate and list unconverted currencies',()=>{
 const rates=[{base:'JPY',target:'TWD',rate:'0.21',date:'2026-11-28',source:'測試'}];
 const list=[{...entry,id:'a',category:'food',amount:'1000',currency:'JPY'},{...entry,id:'b',category:'food',amount:'50',currency:'TWD'},{...entry,id:'c',category:'shopping',amount:'20',currency:'USD'}];
 assert.deepEqual(sumInTwd(list,rates),{twd:'260.00',unconverted:[{currency:'USD',amount:'20.00'}]});
 assert.deepEqual(categoryTotalsInTwd(list,rates).map(t=>[t.key,t.count,t.twd]),[['food',2,'260.00'],['shopping',1,null]]);
 assert.deepEqual(sumInTwd([],rates),{twd:null,unconverted:[]});
});
test('trip days are 1-based inside the trip and null outside or undated',()=>{
 const trip={start:'2026-11-28',end:'2026-12-02'};
 assert.equal(tripDay('2026-11-28',trip),1);assert.equal(tripDay('2026-12-02',trip),5);assert.equal(tripDay('2026-12-03',trip),null);assert.equal(tripDay('',trip),null);assert.equal(tripDay('2026-11-29',{start:'',end:''}),null);
 assert.equal(tripLength(trip),5);assert.equal(tripLength({start:'',end:''}),0);
});
test('expenses group newest day first, undated last, latest entry first within a day',()=>{
 const list=[{...entry,id:'1',date:'2026-11-28'},{...entry,id:'2',date:''},{...entry,id:'3',date:'2026-11-29'},{...entry,id:'4',date:'2026-11-28'}];
 assert.deepEqual(groupExpensesByDate(list).map(g=>[g.date,g.items.map(i=>i.id)]),[['2026-11-29',['3']],['2026-11-28',['4','1']],['',['2']]]);
});
test('local today and carry-home categories',()=>{
 assert.equal(localToday(new Date(2026,0,5,23,59)),'2026-01-05');
 assert.deepEqual(['food','transport','lodging','shopping','other'].map(category=>mayCarryHome({category})),[false,false,false,true,true]);
});
const {paymentTotalsInTwd}=await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
test('payment is optional, validated, and totalled with unrecorded methods kept separate',()=>{
 assert.equal(isExpense({...entry,payment:'transit_card'}),true);assert.equal(isExpense({...entry,payment:'gold'}),false);assert.equal(isExpense(entry),true);
 const rows=paymentTotalsInTwd([{...entry,id:'a',amount:'100',payment:'cash'},{...entry,id:'b',amount:'50'},{...entry,id:'c',amount:'25',payment:'cash'}],[]);
 assert.deepEqual(rows.map(r=>[r.key,r.count,r.twd]),[['unknown',1,'50.00'],['cash',2,'125.00']]);
});
