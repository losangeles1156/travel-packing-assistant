import {test,expect} from '@playwright/test';
const ledgerTab=page=>page.getByRole('button',{name:'旅遊記帳',exact:true});
const journeyTab=page=>page.getByRole('button',{name:'我的旅程',exact:true});
const ledger=page=>page.getByRole('region',{name:'支出明細'});
const addExpense=page=>page.getByRole('button',{name:'＋ 新增支出'});

test('expenses persist separately by trip and currency',async({page})=>{
 await page.goto('/');await page.getByLabel('目的地').fill('東京測試');await page.getByRole('button',{name:'建立旅程'}).click();
 await ledgerTab(page).click();const area=ledger(page);
 for(const [title,amount,currency] of [['午餐','1200','JPY'],['車費','0.10','TWD'],['茶','0.20','TWD']]){await addExpense(page).click();await area.getByLabel('支出名稱').fill(title);await area.getByLabel('金額').fill(amount);await area.getByLabel('幣別（三碼）').fill(currency);await area.getByRole('button',{name:'儲存支出'}).click();}
 const totals=area.getByLabel('各幣別支出合計');await expect(totals.getByText('0.30')).toBeVisible();await expect(totals.getByText('1200.00')).toBeVisible();
 await area.getByRole('button',{name:'編輯 午餐'}).click();await area.getByLabel('金額').fill('1300');await area.getByRole('button',{name:'儲存支出'}).click();await expect(totals.getByText('1300.00')).toBeVisible();
 await journeyTab(page).click();await page.getByText('已儲存至本機',{exact:true}).waitFor();await page.reload();await ledgerTab(page).click();await expect(area.getByText('午餐')).toBeVisible();
 await journeyTab(page).click();await page.getByRole('button',{name:'切換／新增旅程'}).click();await page.getByLabel('目的地').fill('大阪測試');await page.getByRole('button',{name:'建立旅程'}).click();
 await ledgerTab(page).click();await expect(area.getByText('還沒有支出。',{exact:false})).toBeVisible();
});

test('disruption-linked expense is shown in the incident context',async({page})=>{
 await page.goto('/');await page.getByLabel('目的地').fill('事件測試');await page.getByRole('button',{name:'建立旅程'}).click();
 const docs=page.getByRole('region',{name:'航班與住宿'});await docs.getByRole('button',{name:'＋ 新增航班'}).click();await docs.getByLabel('航空公司或航班名稱').fill('航空甲');await docs.getByRole('button',{name:'確認加入旅程'}).click();
 const change=page.getByRole('region',{name:'旅程變動'});await change.getByRole('button',{name:'＋ 記錄航班變動'}).click();await change.getByLabel('選擇航班').selectOption({index:1});await change.getByLabel('資訊來源').fill('航空公司通知');await change.getByRole('button',{name:'確認記錄變動'}).click();
 await ledgerTab(page).click();const area=ledger(page);await addExpense(page).click();await area.getByLabel('支出名稱').fill('延誤住宿費');await area.getByLabel('金額').fill('100');await area.getByLabel('關聯航班變動（選填）').selectOption({index:1});await area.getByLabel('單據狀態').selectOption('needed');await area.getByRole('button',{name:'儲存支出'}).click();
 await journeyTab(page).click();await change.getByText('查看需要確認的事項').click();await expect(change.getByText('延誤住宿費',{exact:false})).toBeVisible();await expect(change.getByText('不代表符合保險理賠條件',{exact:false})).toBeVisible();
});

test('expenses can be created and reopened offline',async({page,context})=>{
 test.skip(process.env.E2E_PWA !== '1','Requires production preview and service worker');await page.goto('/');await page.evaluate(()=>navigator.serviceWorker.ready);await page.reload();await page.getByLabel('目的地').fill('離線測試');await page.getByRole('button',{name:'建立旅程'}).click();await context.setOffline(true);
 await ledgerTab(page).click();const area=ledger(page);await addExpense(page).click();await area.getByLabel('支出名稱').fill('離線車費');await area.getByLabel('金額').fill('80');await area.getByRole('button',{name:'儲存支出'}).click();
 await journeyTab(page).click();await page.getByText('已儲存至本機',{exact:true}).waitFor();await page.reload();await ledgerTab(page).click();await expect(area.getByText('離線車費',{exact:true})).toBeVisible();
});

test('backup and restore retain expenses',async({page})=>{
 await page.goto('/');await page.getByLabel('目的地').fill('備份測試');await page.getByRole('button',{name:'建立旅程'}).click();
 await ledgerTab(page).click();const area=ledger(page);await addExpense(page).click();await area.getByLabel('支出名稱').fill('備份餐費');await area.getByLabel('金額').fill('99');await area.getByRole('button',{name:'儲存支出'}).click();
 await journeyTab(page).click();await page.getByText('已儲存至本機',{exact:true}).waitFor();await page.getByRole('button',{name:'工具'}).click();const backup=page.getByRole('region',{name:'本機資料備份'});await backup.locator('summary').click();const [download]=await Promise.all([page.waitForEvent('download'),backup.getByRole('button',{name:'下載備份',exact:true}).click()]);const path=await download.path();page.once('dialog',dialog=>dialog.accept());await backup.getByRole('button',{name:'刪除全部本機資料'}).click();await expect(backup.getByText('清單與對應舊版副本已刪除',{exact:false})).toBeVisible();await backup.locator('input[type=file]').setInputFiles(path);await backup.getByRole('button',{name:'確認合併'}).click();await expect(backup.getByText('匯入完成。',{exact:true})).toBeVisible();
 await ledgerTab(page).click();await expect(area.getByText('備份餐費',{exact:true})).toBeVisible();
});

test('saving an expense with fresh produce or meat warns right away',async({page})=>{
 await page.goto('/');await page.getByLabel('目的地').fill('入境提醒測試');await page.getByRole('button',{name:'建立旅程'}).click();
 await ledgerTab(page).click();const area=ledger(page);
 const add=async(title,note='')=>{await addExpense(page).click();await area.getByLabel('支出名稱').fill(title);await area.getByLabel('金額').fill('500');await area.getByLabel('幣別（三碼）').fill('JPY');if(note)await area.getByLabel('備註（選填）').fill(note);await area.getByRole('button',{name:'儲存支出'}).click();};
 await add('草莓大福');await expect(area.getByText('可能含有不能帶回台灣的品項',{exact:false})).toHaveCount(0);
 await add('草莓一盒');const alert=area.locator('.expense-risk-alert');await expect(alert).toContainText('「草莓一盒」可能含有不能帶回台灣的品項');await expect(alert).toBeFocused();
 await alert.getByRole('button',{name:'會在當地吃完'}).click();await expect(alert).toHaveCount(0);await expect(area.getByText('已記下「草莓一盒」會在當地吃完',{exact:false})).toBeVisible();
 await add('超市採買','和牛 2 盒');await expect(alert).toContainText('動物產品');
 await alert.getByRole('button',{name:'加入跨境檢核'}).click();await expect(alert).toHaveCount(0);
 await expect(page.getByRole('region',{name:'跨境物品清單'})).toContainText('1 件待確認');await expect(page.getByRole('region',{name:'消費紀錄風險偵測'}).getByRole('button',{name:'加入檢核'})).toHaveCount(0);
});

test('pasted receipt text fills an expense draft locally and keeps typed values',async({page})=>{
 await page.goto('/');await page.getByLabel('目的地').fill('收據測試');await page.getByRole('button',{name:'建立旅程'}).click();
 await ledgerTab(page).click();const area=ledger(page);
 await addExpense(page).click();
 await area.getByLabel('金額').fill('5000');
 await area.locator('.receipt-text summary').click();
 await area.getByLabel('收據文字').fill('ファミリーマート 新宿東口店\n2026年11月25日 14:32\n和牛 切り落とし ￥３，２８０※\nいちご 1パック ￥９８０※\n合計 ¥4,260\nお預り ¥5,000');
 await area.getByRole('button',{name:'解析並填入'}).click();
 const result=area.getByRole('status').filter({hasText:'已填入'});
 await expect(result).toContainText('已填入：名稱、日期、付款方式、品項（辨識到 2 個品項）');
 await expect(area.getByRole('combobox',{name:/^付款方式/})).toHaveValue('cash');
 await expect(result).toContainText('保留你已填的：金額、幣別');
 await expect(area.getByLabel('支出名稱')).toHaveValue('ファミリーマート 新宿東口店');
 await expect(area.getByLabel('金額')).toHaveValue('5000');
 await expect(area.getByLabel('日期（選填）')).toHaveValue('2026-11-25');
 await expect(area.getByLabel('備註（選填）')).toHaveValue('品項：和牛 切り落とし、いちご 1パック');
 await area.getByLabel('金額').fill('');await area.getByRole('button',{name:'解析並填入'}).click();
 await expect(area.getByLabel('金額')).toHaveValue('4260');await expect(area.getByLabel('幣別（三碼）')).toHaveValue('JPY');
 await expect(area.getByLabel('備註（選填）')).toHaveValue('品項：和牛 切り落とし、いちご 1パック');
 await area.getByRole('button',{name:'儲存支出'}).click();
 const alert=area.locator('.expense-risk-alert');await expect(alert).toContainText('動物產品');await expect(alert).toContainText('植物及農產品');
 await addExpense(page).click();await area.locator('.receipt-text summary').click();
 await area.getByRole('button',{name:'解析並填入'}).click();await expect(area.getByRole('alert').filter({hasText:'請先貼上收據文字'})).toBeVisible();
});

const sharedReceipt='ローソン 梅田店\n2026年11月26日 21:10\nいちご 1パック ¥980※\n合計 ¥980';
test('receipt text shared from Android waits for a trip, then opens a filled expense draft on the ledger page',async({page})=>{
 await page.goto('/?receipt_text='+encodeURIComponent(sharedReceipt));
 await expect(page.getByRole('status').filter({hasText:'已收到分享的收據文字'})).toBeVisible();
 expect(page.url()).not.toContain('receipt_text');
 await page.getByLabel('目的地').fill('大阪');await page.getByRole('button',{name:'建立旅程'}).click();
 const area=ledger(page);
 await expect(area.getByLabel('支出名稱')).toHaveValue('ローソン 梅田店');
 await expect(area.getByLabel('金額')).toHaveValue('980');
 await expect(area.getByLabel('分類')).toHaveValue('shopping');
 await expect(area.getByRole('status').filter({hasText:'已填入'})).toBeVisible();
});

test('receipt text shared into an existing trip opens the expense draft directly',async({page})=>{
 await page.goto('/');await page.getByLabel('目的地').fill('京都');await page.getByRole('button',{name:'建立旅程'}).click();
 await page.getByText('已儲存至本機',{exact:true}).waitFor();
 await page.goto('/?receipt_title=%E6%94%B6%E6%93%9A&receipt_text='+encodeURIComponent(sharedReceipt));
 const area=ledger(page);
 await expect(area.getByLabel('支出名稱')).toHaveValue('ローソン 梅田店');
 await expect(area.getByLabel('收據文字')).toHaveValue(sharedReceipt);
 expect(page.url()).not.toContain('receipt_text');
});

test('ledger page header opens the receipt capture steps',async({page})=>{
 await page.goto('/');await page.getByLabel('目的地').fill('札幌');await page.getByRole('button',{name:'建立旅程'}).click();
 await ledgerTab(page).click();
 await page.getByRole('button',{name:'拍收據記帳'}).click();
 const area=ledger(page);
 await expect(area.getByText('選取文字後按「分享」，選「旅程準備」',{exact:false})).toBeVisible();
 await expect(area.getByLabel('收據文字')).toHaveValue('');
 await expect(area.getByLabel('分類')).toHaveValue('shopping');
});

test('ledger page without a trip points back to the journey page',async({page})=>{
 await page.goto('/');await ledgerTab(page).click();
 await expect(page.getByText('請先在「我的旅程」建立或選擇一趟旅程',{exact:false})).toBeVisible();
 await page.getByRole('button',{name:'前往我的旅程'}).click();await expect(page.getByLabel('目的地')).toBeVisible();
});

test('ledger groups by trip day, totals by category in TWD, and skips border alerts for meals',async({page})=>{
 await page.goto('/');await page.getByLabel('目的地').fill('熊本');await page.getByRole('button',{name:'建立旅程'}).click();
 await ledgerTab(page).click();const area=ledger(page);
 await area.getByText('匯率估算（手動輸入）').click();
 await area.getByLabel('原幣（三碼）').fill('JPY');await area.getByLabel('目標幣（三碼）').fill('TWD');await area.getByLabel('每 1 原幣的匯率').fill('0.21');await area.getByLabel('匯率日期').fill('2026-11-28');await area.getByLabel('匯率來源').fill('測試牌告');
 await area.getByRole('button',{name:'儲存匯率'}).click();
 const now=new Date();const today=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
 const add=async(title,amount,category,currency='JPY',payment='unknown')=>{await addExpense(page).click();await expect(area.getByLabel('日期（選填）')).toHaveValue(today);await area.getByLabel('支出名稱').fill(title);await area.getByLabel('金額').fill(amount);await area.getByLabel('幣別（三碼）').fill(currency);await area.getByLabel('分類').selectOption(category);await area.getByRole('combobox',{name:/^付款方式/}).selectOption(payment);await area.getByRole('button',{name:'儲存支出'}).click();};
 await add('肯德基 雞腿漢堡','800','food');
 await expect(area.locator('.expense-risk-alert')).toHaveCount(0);
 await add('熊本和牛','5000','shopping','JPY','card');
 await expect(area.locator('.expense-risk-alert')).toContainText('動物產品');
 await area.getByRole('button',{name:'稍後再說'}).click();
 await add('高速巴士','2000','transport','JPY','transit_card');
 await add('紀念品','30','other','USD');
 const summary=page.getByRole('region',{name:'這趟旅程的花費'});
 await expect(summary).toContainText('約 NT$1,638');
 await expect(summary).toContainText('4 筆・第 1 天，共 5 天');
 await expect(summary).toContainText('USD 30 還沒有換成 TWD 的匯率');
 const rows=summary.getByRole('list',{name:'各類別花費'}).getByRole('listitem');
 await expect(rows).toHaveText([/購物.*NT\$1,050.*64%/,/交通.*NT\$420.*26%/,/餐飲.*NT\$168.*10%/,/其他.*尚未換算/]);
 await expect(area.getByRole('heading',{name:/第 1 天・.*約 NT\$1,638/})).toBeVisible();
 await expect(summary.getByRole('list',{name:'各付款方式花費'}).getByRole('listitem')).toHaveText([/信用卡.*NT\$1,050/,/交通 IC 卡.*NT\$420/,/未記錄.*NT\$168/]);
 await expect(area.getByText('JPY 5000 · 信用卡')).toBeVisible();
 await journeyTab(page).click();
 await expect(page.getByRole('region',{name:'旅途花費'})).toContainText('4 筆・約 NT$1,638');
});

test('shopping analysis charts daily spend and what is carried home',async({page})=>{
 await page.goto('/');await page.getByLabel('目的地').fill('熊本');await page.getByRole('button',{name:'建立旅程'}).click();
 await ledgerTab(page).click();const area=ledger(page);
 await area.getByText('匯率估算（手動輸入）').click();
 await area.getByLabel('原幣（三碼）').fill('JPY');await area.getByLabel('目標幣（三碼）').fill('TWD');await area.getByLabel('每 1 原幣的匯率').fill('0.2');await area.getByLabel('匯率日期').fill('2026-11-28');await area.getByLabel('匯率來源').fill('測試牌告');
 await area.getByRole('button',{name:'儲存匯率'}).click();
 const now=new Date();const day=n=>{const d=new Date(now.getFullYear(),now.getMonth(),now.getDate()+n);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
 const add=async(title,amount,offset,action)=>{await addExpense(page).click();await area.getByLabel('支出名稱').fill(title);await area.getByLabel('金額').fill(amount);await area.getByLabel('幣別（三碼）').fill('JPY');await area.getByLabel('日期（選填）').fill(day(offset));await area.getByLabel('分類').selectOption('shopping');await area.getByRole('button',{name:'儲存支出'}).click();if(action)await area.locator('.expense-risk-alert').getByRole('button',{name:action}).click();};
 await add('熊本熊周邊','3000',0);
 await add('阿蘇草莓','1000',1,'會在當地吃完');
 await add('馬肉燻製禮盒','5000',1,'加入跨境檢核');
 const analysis=page.getByRole('region',{name:'購物分析'});
 const chart=analysis.getByRole('group',{name:'每日購物金額長條圖'});
 await expect(chart.getByRole('button')).toHaveCount(5);
 await expect(analysis.locator('.analysis-readout').first()).toContainText('第 2 天');
 await expect(analysis.locator('.analysis-readout').first()).toContainText('NT$1,200（購物 2 筆）');
 await chart.getByRole('button',{name:/^第 1 天/}).click();
 await expect(analysis.locator('.analysis-readout').first()).toContainText('第 1 天・');
 await expect(analysis.locator('.analysis-readout').first()).toContainText('約 NT$600（購物 1 筆）');
 await expect(chart.getByRole('button',{name:/^第 3 天.*沒有購物/})).toBeVisible();
 await analysis.getByText('以表格檢視').click();
 await expect(analysis.getByRole('table')).toContainText('NT$1,200');
 const legend=analysis.locator('.carry-legend li');
 await expect(legend).toHaveText([/尚未決定.*NT\$1,000/,/在當地用掉.*NT\$200/,/尚未標記.*NT\$600/]);
 await analysis.getByRole('button',{name:/^尚未決定/}).click();
 await expect(analysis.locator('.analysis-readout').nth(1)).toContainText('尚未決定：約 NT$1,000・56%（1 筆）');
});
