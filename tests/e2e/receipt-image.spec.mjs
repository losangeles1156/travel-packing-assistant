import {test,expect} from '@playwright/test';
async function png(page){return Buffer.from(await page.evaluate(()=>{const canvas=document.createElement('canvas');canvas.width=200;canvas.height=100;const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,200,100);ctx.fillStyle='black';ctx.fillText('TEST',10,20);return canvas.toDataURL('image/png').split(',')[1];}),'base64');}
const ledgerTab=page=>page.getByRole('button',{name:'旅遊記帳',exact:true});
const journeyTab=page=>page.getByRole('button',{name:'我的旅程',exact:true});
const daily=page=>page.getByRole('region',{name:'每日帳本'});
async function startExpense(page,title,amount){await page.getByRole('button',{name:'記一筆'}).click();const s=page.getByRole('dialog');await s.getByLabel('名稱').fill(title);await s.getByLabel('金額',{exact:true}).fill(amount);await s.getByText('更多：備註',{exact:false}).click();return s;}
test('receipt image persists, rejects unsupported type and can be removed',async({page})=>{
 await page.goto('/');await page.getByLabel('目的地').fill('單據測試');await page.getByRole('button',{name:'建立旅程'}).click();await ledgerTab(page).click();
 const s=await startExpense(page,'餐費','300');
 await s.getByLabel('選擇單據圖片').setInputFiles({name:'bad.svg',mimeType:'image/svg+xml',buffer:Buffer.from('<svg/>')});await expect(s.getByRole('alert')).toContainText('請選擇 JPEG');
 await s.getByLabel('選擇單據圖片').setInputFiles({name:'receipt.png',mimeType:'image/png',buffer:await png(page)});await expect(s.getByAltText('餐費 的單據影像')).toBeVisible();
 await s.getByRole('button',{name:'記下這筆'}).click();
 await journeyTab(page).click();await page.getByText('已儲存至本機',{exact:true}).waitFor();await page.reload();await ledgerTab(page).click();
 const row=daily(page).getByRole('button',{name:/^編輯 餐費/});await expect(row).toContainText('有單據');
 await row.click();const edit=page.getByRole('dialog');await expect(edit.getByAltText('餐費 的單據影像')).toBeVisible();
 await edit.getByRole('button',{name:'移除這張單據'}).click();await expect(edit.getByText('儲存後將移除此單據影像。')).toBeVisible();await edit.getByRole('button',{name:'儲存修改'}).click();
 await expect(row).not.toContainText('有單據');
});
test('receipt image can be added and reopened offline',async({page,context})=>{
 test.skip(process.env.E2E_PWA!=='1','Requires production preview and service worker');await page.goto('/');await page.evaluate(()=>navigator.serviceWorker.ready);await page.reload();await page.getByLabel('目的地').fill('離線單據');await page.getByRole('button',{name:'建立旅程'}).click();await context.setOffline(true);
 await ledgerTab(page).click();const s=await startExpense(page,'票券','50');
 await s.getByLabel('選擇單據圖片').setInputFiles({name:'receipt.png',mimeType:'image/png',buffer:await png(page)});await expect(s.getByAltText('票券 的單據影像')).toBeVisible();await s.getByRole('button',{name:'記下這筆'}).click();
 await journeyTab(page).click();await page.getByText('已儲存至本機',{exact:true}).waitFor();await page.reload();await ledgerTab(page).click();
 await daily(page).getByRole('button',{name:/^編輯 票券/}).click();await expect(page.getByRole('dialog').getByAltText('票券 的單據影像')).toBeVisible();
});
