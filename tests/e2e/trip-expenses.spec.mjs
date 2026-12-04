import {test,expect} from '@playwright/test';
import { openCheckpoint } from './route.mjs';
const ledgerTab=page=>page.getByRole('button',{name:'消費與申報',exact:true});
const journeyTab=page=>page.getByRole('button',{name:'路線',exact:true});
const daily=page=>page.getByRole('region',{name:'每日帳本'});
const sheet=page=>page.getByRole('dialog');
const showOverview=page=>page.getByRole('group',{name:'帳本檢視'}).getByRole('button',{name:'旅程總覽'}).click();
const showDaily=page=>page.getByRole('group',{name:'帳本檢視'}).getByRole('button',{name:'每日帳本'}).click();
const localDate=(offset=0)=>{const d=new Date();d.setDate(d.getDate()+offset);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
async function createTrip(page,name){await page.goto('/');await page.getByLabel('目的地').fill(name);await page.getByRole('button',{name:'建立旅程'}).click();}
async function addExpense(page,{title,amount,currency,category,payment,date,note}){
 await page.getByRole('button',{name:'記一筆'}).click();const s=sheet(page);
 await s.getByLabel('金額',{exact:true}).fill(amount);if(currency)await s.getByLabel('幣別（三碼）').fill(currency);await s.getByLabel('名稱').fill(title);
 if(category)await s.getByRole('group',{name:'分類'}).getByRole('button',{name:category,exact:true}).click();
 if(payment)await s.getByRole('group',{name:'付款方式'}).getByRole('button',{name:payment,exact:true}).click();
 if(date)await s.getByLabel('日期',{exact:true}).fill(date);
 if(note){await s.getByText('更多：備註',{exact:false}).click();await s.getByLabel('備註（選填）').fill(note);}
 await s.getByRole('button',{name:'記下這筆'}).click();await expect(s).toHaveCount(0);
}
async function addRate(page,rate){
 await showOverview(page);const ov=page.locator('.ledger-overview');await ov.getByText('匯率估算（手動輸入）').click();
 await ov.getByLabel('原幣（三碼）').fill('JPY');await ov.getByLabel('目標幣（三碼）').fill('TWD');await ov.getByLabel('每 1 原幣的匯率').fill(rate);await ov.getByLabel('匯率日期').fill('2026-11-28');await ov.getByLabel('匯率來源').fill('測試牌告');
 await ov.getByRole('button',{name:'儲存匯率'}).click();await showDaily(page);
}

test('expenses persist separately by trip and currency',async({page})=>{
 await createTrip(page,'東京測試');await ledgerTab(page).click();
 await addExpense(page,{title:'午餐',amount:'1200'});
 await addExpense(page,{title:'車費',amount:'0.10',currency:'TWD'});
 await addExpense(page,{title:'茶',amount:'0.20',currency:'TWD'});
 await expect(daily(page).getByRole('button',{name:/^編輯 午餐/})).toContainText('JPY 1,200');
 await showOverview(page);const totals=page.getByLabel('各幣別支出合計');await expect(totals.getByText('0.30')).toBeVisible();await expect(totals.getByText('1200.00')).toBeVisible();
 await showDaily(page);await daily(page).getByRole('button',{name:/^編輯 午餐/}).click();await expect(sheet(page).getByRole('heading',{name:'編輯支出'})).toBeVisible();
 await sheet(page).getByLabel('金額',{exact:true}).fill('1300');await sheet(page).getByRole('button',{name:'儲存修改'}).click();
 await showOverview(page);await expect(totals.getByText('1300.00')).toBeVisible();
 await journeyTab(page).click();await page.getByText('已儲存至本機',{exact:true}).waitFor();await page.reload();await ledgerTab(page).click();await expect(daily(page).getByText('午餐')).toBeVisible();
 await journeyTab(page).click();await page.getByRole('button',{name:'切換／新增旅程'}).click();await page.getByLabel('目的地').fill('大阪測試');await page.getByRole('button',{name:'建立旅程'}).click();
 await ledgerTab(page).click();await expect(daily(page).getByText('這一頁還是空白的')).toBeVisible();
});

test('disruption-linked expense is shown in the incident context',async({page})=>{
 await createTrip(page,'事件測試');
 await openCheckpoint(page,'機場與航班');const docs=page.getByRole('region',{name:'航班與住宿'});await docs.getByRole('button',{name:'＋ 新增航班'}).click();await docs.getByLabel('航空公司或航班名稱').fill('航空甲');await docs.getByRole('button',{name:'確認加入旅程'}).click();
 const change=page.getByRole('region',{name:'旅程變動'});await change.getByRole('button',{name:'＋ 記錄航班變動'}).click();await change.getByLabel('選擇航班').selectOption({index:1});await change.getByLabel('資訊來源').fill('航空公司通知');await change.getByRole('button',{name:'確認記錄變動'}).click();
 await ledgerTab(page).click();await page.getByRole('button',{name:'記一筆'}).click();const s=sheet(page);
 await s.getByLabel('金額',{exact:true}).fill('100');await s.getByLabel('名稱').fill('延誤住宿費');await s.getByText('更多：備註',{exact:false}).click();
 await s.getByLabel('關聯航班變動（選填）').selectOption({index:1});await s.getByLabel('單據狀態').selectOption('needed');await s.getByRole('button',{name:'記下這筆'}).click();
 await openCheckpoint(page,'機場與航班');await change.getByText('查看需要確認的事項').click();await expect(change.getByText('延誤住宿費',{exact:false})).toBeVisible();await expect(change.getByText('不代表符合保險理賠條件',{exact:false})).toBeVisible();
});

test('expenses can be created and reopened offline',async({page,context})=>{
 test.skip(process.env.E2E_PWA !== '1','Requires production preview and service worker');await page.goto('/');await page.evaluate(()=>navigator.serviceWorker.ready);await page.reload();await page.getByLabel('目的地').fill('離線測試');await page.getByRole('button',{name:'建立旅程'}).click();await context.setOffline(true);
 await ledgerTab(page).click();await addExpense(page,{title:'離線車費',amount:'80'});
 await journeyTab(page).click();await page.getByText('已儲存至本機',{exact:true}).waitFor();await page.reload();await ledgerTab(page).click();await expect(daily(page).getByRole('button',{name:/^編輯 離線車費/})).toBeVisible();
});

test('backup and restore retain expenses',async({page})=>{
 await createTrip(page,'備份測試');await ledgerTab(page).click();await addExpense(page,{title:'備份餐費',amount:'99'});
 await journeyTab(page).click();await page.getByText('已儲存至本機',{exact:true}).waitFor();await page.getByRole('button',{name:'工具'}).click();const backup=page.getByRole('region',{name:'本機資料備份'});await backup.locator('summary').click();const [download]=await Promise.all([page.waitForEvent('download'),backup.getByRole('button',{name:'下載備份',exact:true}).click()]);const path=await download.path();page.once('dialog',dialog=>dialog.accept());await backup.getByRole('button',{name:'刪除全部本機資料'}).click();await expect(backup.getByText('清單與對應舊版副本已刪除',{exact:false})).toBeVisible();await backup.locator('input[type=file]').setInputFiles(path);await backup.getByRole('button',{name:'確認合併'}).click();await expect(backup.getByText('匯入完成。',{exact:true})).toBeVisible();
 await ledgerTab(page).click();await expect(daily(page).getByRole('button',{name:/^編輯 備份餐費/})).toBeVisible();
});

test('saving an expense with fresh produce or meat warns in the sheet and right after saving',async({page})=>{
 await createTrip(page,'入境提醒測試');await ledgerTab(page).click();
 await addExpense(page,{title:'草莓大福',amount:'500'});await expect(page.locator('.expense-risk-alert')).toHaveCount(0);
 await page.getByRole('button',{name:'記一筆'}).click();await sheet(page).getByLabel('名稱').fill('草莓一盒');
 await expect(sheet(page).getByRole('note')).toContainText('植物及農產品');
 await sheet(page).getByLabel('金額',{exact:true}).fill('500');await sheet(page).getByRole('button',{name:'記下這筆'}).click();
 const alert=page.locator('.expense-risk-alert');await expect(alert).toContainText('「草莓一盒」可能含有不能帶回台灣的品項');await expect(alert).toBeFocused();
 await alert.getByRole('button',{name:'會在當地吃完'}).click();await expect(alert).toHaveCount(0);await expect(page.getByText('已記下「草莓一盒」會在當地吃完',{exact:false})).toBeVisible();
 await expect(daily(page).getByRole('button',{name:/^編輯 草莓一盒/})).toContainText('當地用掉');
 await addExpense(page,{title:'超市採買',amount:'500',note:'和牛 2 盒'});await expect(alert).toContainText('動物產品');
 await expect(daily(page).getByRole('button',{name:/^編輯 超市採買/})).toContainText('入境須申報');
 await alert.getByRole('button',{name:'加入跨境檢核'}).click();await expect(alert).toHaveCount(0);
 await expect(daily(page).getByRole('button',{name:/^編輯 超市採買/})).toContainText('待決定');
 await showOverview(page);await expect(page.getByRole('region',{name:'跨境物品清單'})).toContainText('1 件待確認');
});

test('pasted receipt text fills an expense draft locally and keeps typed values',async({page})=>{
 await createTrip(page,'收據測試');await ledgerTab(page).click();
 await page.getByRole('button',{name:'記一筆'}).click();const s=sheet(page);
 await s.getByLabel('金額',{exact:true}).fill('5000');
 await s.locator('.receipt-text summary').click();
 await s.getByLabel('收據文字').fill('ファミリーマート 新宿東口店\n2026年11月25日 14:32\n和牛 切り落とし ￥３，２８０※\nいちご 1パック ￥９８０※\n合計 ¥4,260\nお預り ¥5,000');
 await s.getByRole('button',{name:'解析並填入'}).click();
 const result=s.getByRole('status').filter({hasText:'已填入'});
 await expect(result).toContainText('已填入：名稱、日期、付款方式、品項（辨識到 2 個品項）');
 await expect(result).toContainText('保留你已填的：金額');
 await expect(s.getByRole('group',{name:'付款方式'}).getByRole('button',{name:'現金'})).toHaveAttribute('aria-pressed','true');
 await expect(s.getByRole('group',{name:'分類'}).getByRole('button',{name:'購物'})).toHaveAttribute('aria-pressed','true');
 await expect(s.getByLabel('名稱')).toHaveValue('ファミリーマート 新宿東口店');
 await expect(s.getByLabel('金額',{exact:true})).toHaveValue('5000');
 await expect(s.getByLabel('日期',{exact:true})).toHaveValue('2026-11-25');
 await expect(s.getByLabel('備註（選填）')).toHaveValue('品項：和牛 切り落とし、いちご 1パック');
 await s.getByLabel('金額',{exact:true}).fill('');await s.getByRole('button',{name:'解析並填入'}).click();
 await expect(s.getByLabel('金額',{exact:true})).toHaveValue('4260');await expect(s.getByLabel('幣別（三碼）')).toHaveValue('JPY');
 await expect(s.getByLabel('備註（選填）')).toHaveValue('品項：和牛 切り落とし、いちご 1パック');
 await s.getByRole('button',{name:'記下這筆'}).click();
 const alert=page.locator('.expense-risk-alert');await expect(alert).toContainText('動物產品');await expect(alert).toContainText('植物及農產品');
 await expect(page.getByRole('group',{name:'選擇旅程天數'}).getByRole('button',{pressed:true})).toContainText('其他');
 await page.getByRole('button',{name:'記一筆'}).click();await sheet(page).locator('.receipt-text summary').click();
 await sheet(page).getByRole('button',{name:'解析並填入'}).click();await expect(sheet(page).getByRole('alert').filter({hasText:'請先貼上收據文字'})).toBeVisible();
});

const sharedReceipt='ローソン 梅田店\n2026年11月26日 21:10\nいちご 1パック ¥980※\n合計 ¥980';
test('receipt text shared from Android waits for a trip, then opens a filled expense sheet',async({page})=>{
 await page.goto('/?receipt_text='+encodeURIComponent(sharedReceipt));
 await expect(page.getByRole('status').filter({hasText:'已收到分享的收據文字'})).toBeVisible();
 expect(page.url()).not.toContain('receipt_text');
 await page.getByLabel('目的地').fill('大阪');await page.getByRole('button',{name:'建立旅程'}).click();
 const s=sheet(page);
 await expect(s.getByLabel('名稱')).toHaveValue('ローソン 梅田店');
 await expect(s.getByLabel('金額',{exact:true})).toHaveValue('980');
 await expect(s.getByRole('group',{name:'分類'}).getByRole('button',{name:'購物'})).toHaveAttribute('aria-pressed','true');
 await expect(s.getByRole('status').filter({hasText:'已填入'})).toBeVisible();
});

test('receipt text shared into an existing trip opens the expense sheet directly',async({page})=>{
 await createTrip(page,'京都');await page.getByText('已儲存至本機',{exact:true}).waitFor();
 await page.goto('/?receipt_title=%E6%94%B6%E6%93%9A&receipt_text='+encodeURIComponent(sharedReceipt));
 const s=sheet(page);
 await expect(s.getByLabel('名稱')).toHaveValue('ローソン 梅田店');
 await expect(s.getByLabel('收據文字')).toHaveValue(sharedReceipt);
 expect(page.url()).not.toContain('receipt_text');
});

test('the receipt button opens the capture steps in the sheet',async({page})=>{
 await createTrip(page,'札幌');await ledgerTab(page).click();
 await page.getByRole('button',{name:'拍收據'}).click();const s=sheet(page);
 await expect(s.getByText('選取文字後按「分享」，選「旅程準備」',{exact:false})).toBeVisible();
 await expect(s.getByLabel('收據文字')).toHaveValue('');
 await expect(s.getByRole('group',{name:'分類'}).getByRole('button',{name:'購物'})).toHaveAttribute('aria-pressed','true');
 await page.keyboard.press('Escape');await expect(s).toHaveCount(0);
});

test('ledger page without a trip points back to the journey page',async({page})=>{
 await page.goto('/');await ledgerTab(page).click();
 await expect(page.getByText('請先建立或選擇一趟旅程',{exact:false})).toBeVisible();
 await page.getByRole('button',{name:'建立或選擇旅程'}).click();await expect(page.getByLabel('目的地')).toBeVisible();
});

test('daily pages total in TWD, deleting works from the sheet, and meals skip border alerts',async({page})=>{
 await createTrip(page,'熊本');await ledgerTab(page).click();await addRate(page,'0.21');
 await page.getByRole('button',{name:'記一筆'}).click();await expect(sheet(page).getByLabel('日期',{exact:true})).toHaveValue(localDate());await expect(sheet(page).getByLabel('幣別（三碼）')).toHaveValue('JPY');await page.keyboard.press('Escape');
 await addExpense(page,{title:'肯德基 雞腿漢堡',amount:'800',category:'餐飲'});
 await expect(page.locator('.expense-risk-alert')).toHaveCount(0);
 await addExpense(page,{title:'熊本和牛',amount:'5000',category:'購物',payment:'信用卡'});
 await expect(page.locator('.expense-risk-alert')).toContainText('動物產品');
 await page.getByRole('button',{name:'稍後再說'}).click();
 await addExpense(page,{title:'高速巴士',amount:'2000',category:'交通',payment:'交通 IC 卡'});
 await addExpense(page,{title:'紀念品',amount:'30',currency:'USD',category:'其他'});
 await addExpense(page,{title:'隔天門票',amount:'1000',category:'其他',date:localDate(1)});
 const tabs=page.getByRole('group',{name:'選擇旅程天數'});
 await expect(tabs.getByRole('button',{pressed:true})).toContainText('D2');
 await tabs.getByRole('button',{name:/^D1/}).click();
 const day=daily(page);await expect(day.getByRole('heading',{name:/^第 1 天/})).toBeVisible();await expect(day.locator('.day-page-total')).toContainText('約 NT$1,638');
 await expect(day.getByRole('button',{name:/^編輯 熊本和牛/})).toContainText('購物・信用卡');await expect(day.getByRole('button',{name:/^編輯 熊本和牛/})).toContainText('JPY 5,000');
 await showOverview(page);
 const summary=page.getByRole('region',{name:'這趟旅程花了'});
 await expect(summary).toContainText('約 NT$1,848');
 await expect(summary).toContainText('5 筆・已記帳 2 天');
 await expect(summary).toContainText('USD 30 還沒有換成 TWD 的匯率');
 await expect(summary.getByRole('list',{name:'各類別花費'}).getByRole('listitem')).toHaveText([/購物.*NT\$1,050.*57%/,/交通.*NT\$420.*23%/,/其他.*NT\$210.*11%/,/餐飲.*NT\$168.*9%/]);
 await expect(summary.getByRole('list',{name:'各付款方式花費'}).getByRole('listitem')).toHaveText([/信用卡.*NT\$1,050/,/交通 IC 卡.*NT\$420/,/未記錄.*NT\$378/]);
 await showDaily(page);await tabs.getByRole('button',{name:/^D2/}).click();
 page.once('dialog',dialog=>dialog.accept());
 await daily(page).getByRole('button',{name:/^編輯 隔天門票/}).click();await sheet(page).getByRole('button',{name:'刪除 隔天門票'}).click();
 await expect(daily(page).getByText('這一頁還是空白的')).toBeVisible();
 await openCheckpoint(page,'旅途中');
 await expect(page.getByRole('region',{name:'旅途花費'})).toContainText('4 筆・約 NT$1,638');
});

test('overview charts daily spend, shopping only, and what is carried home',async({page})=>{
 await createTrip(page,'熊本');await ledgerTab(page).click();await addRate(page,'0.2');
 await addExpense(page,{title:'熊本熊周邊',amount:'3000',category:'購物'});
 await addExpense(page,{title:'阿蘇草莓',amount:'1000',category:'購物',date:localDate(1)});await page.locator('.expense-risk-alert').getByRole('button',{name:'會在當地吃完'}).click();
 await addExpense(page,{title:'馬肉燻製禮盒',amount:'5000',category:'購物',date:localDate(1)});await page.locator('.expense-risk-alert').getByRole('button',{name:'加入跨境檢核'}).click();
 await addExpense(page,{title:'晚餐',amount:'2000',category:'餐飲',date:localDate(2)});
 await showOverview(page);
 const readout=page.locator('.analysis-readout').first();
 await expect(page.getByRole('group',{name:'每日花費長條圖'}).getByRole('button')).toHaveCount(5);
 await expect(readout).toContainText('第 2 天');await expect(readout).toContainText('NT$1,200（2 筆）');
 await page.getByRole('group',{name:'圖表範圍'}).getByRole('button',{name:'只看購物'}).click();
 const chart=page.getByRole('group',{name:'每日購物長條圖'});
 await expect(chart.getByRole('button',{name:/^第 3 天.*還沒有購物/})).toBeVisible();
 await chart.getByRole('button',{name:/^第 1 天/}).click();await expect(readout).toContainText('購物約 NT$600（1 筆）');
 await page.getByText('以表格檢視').click();await expect(page.getByRole('table')).toContainText('NT$1,200');
 const legend=page.locator('.carry-legend li');
 await expect(legend).toHaveText([/尚未決定.*NT\$1,000/,/在當地用掉.*NT\$200/,/尚未標記.*NT\$600/]);
 await page.getByRole('group',{name:'購物帶回比例'}).getByRole('button',{name:/^尚未決定/}).click();
 await expect(page.locator('.analysis-readout').nth(1)).toContainText('尚未決定：約 NT$1,000・56%（1 筆）');
});
