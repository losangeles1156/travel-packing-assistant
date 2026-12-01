import {test,expect} from '@playwright/test';
const ledgerTab=page=>page.getByRole('button',{name:'旅遊記帳',exact:true});
const journeyTab=page=>page.getByRole('button',{name:'我的旅程',exact:true});
const showOverview=page=>page.getByRole('group',{name:'帳本檢視'}).getByRole('button',{name:'旅程總覽'}).click();
const overview=page=>page.locator('.ledger-overview');
async function addRate(page,rate,source){const ov=overview(page);await ov.getByText('匯率估算（手動輸入）').click();await ov.getByLabel('原幣（三碼）').fill('JPY');await ov.getByLabel('每 1 原幣的匯率').fill(rate);await ov.getByLabel('匯率日期').fill('2026-11-13');await ov.getByLabel('匯率來源').fill(source);await ov.getByRole('button',{name:'儲存匯率'}).click();}

test('manual rates estimate expense totals and survive reload',async({page})=>{
 await page.goto('/');await page.getByLabel('目的地').fill('匯率測試');await page.getByRole('button',{name:'建立旅程'}).click();await ledgerTab(page).click();
 await page.getByRole('button',{name:'記一筆'}).click();const sheet=page.getByRole('dialog');await sheet.getByLabel('名稱').fill('午餐');await sheet.getByLabel('金額',{exact:true}).fill('1200');await sheet.getByLabel('幣別（三碼）').fill('JPY');
 await expect(sheet.getByText('還沒有 JPY → TWD 的匯率',{exact:false})).toBeVisible();await sheet.getByRole('button',{name:'記下這筆'}).click();
 await showOverview(page);await addRate(page,'0.21','測試銀行');await expect(overview(page).getByText('TWD 252.00',{exact:false})).toBeVisible();
 await page.getByRole('button',{name:'記一筆'}).click();await page.getByRole('dialog').getByLabel('金額',{exact:true}).fill('1000');await expect(page.getByRole('dialog').getByText('≈ NT$210',{exact:false})).toBeVisible();await page.keyboard.press('Escape');
 await journeyTab(page).click();await page.getByText('已儲存至本機',{exact:true}).waitFor();await page.reload();await ledgerTab(page).click();await showOverview(page);
 await overview(page).getByText('匯率估算（手動輸入）').click();await expect(overview(page).getByText('TWD 252.00',{exact:false})).toBeVisible();await expect(overview(page).getByText('測試銀行',{exact:false})).toBeVisible();
});

test('manual rates remain available offline',async({page,context})=>{
 test.skip(process.env.E2E_PWA!=='1','Requires production preview and service worker');await page.goto('/');await page.evaluate(()=>navigator.serviceWorker.ready);await page.reload();await page.getByLabel('目的地').fill('離線測試');await page.getByRole('button',{name:'建立旅程'}).click();await context.setOffline(true);
 await ledgerTab(page).click();await showOverview(page);await addRate(page,'0.2','測試資料');
 await journeyTab(page).click();await page.getByText('已儲存至本機',{exact:true}).waitFor();await page.reload();await ledgerTab(page).click();await showOverview(page);
 await overview(page).getByText('匯率估算（手動輸入）').click();await expect(overview(page).getByText('測試資料',{exact:false})).toBeVisible();
});
