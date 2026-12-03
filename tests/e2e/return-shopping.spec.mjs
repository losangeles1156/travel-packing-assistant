import { test, expect } from '@playwright/test';
import { openCheckpoint } from './route.mjs';

const ledgerTab = page => page.getByRole('button',{name:'消費與申報',exact:true});
const journeyTab = page => page.getByRole('button',{name:'路線',exact:true});
const showOverview = page => page.getByRole('group',{name:'帳本檢視'}).getByRole('button',{name:'旅程總覽'}).click();
const showDaily = page => page.getByRole('group',{name:'帳本檢視'}).getByRole('button',{name:'每日帳本'}).click();

test('several cross-border items link to one payment and survive plan changes and payment deletion', async ({page}) => {
  await page.goto('/');
  await page.getByLabel('目的地').fill('大阪');
  await page.getByRole('button',{name:'建立旅程'}).click();
  const checklist = page.getByRole('region',{name:'跨境物品清單'});
  const customsStation = page.getByRole('button',{name:/^T05 回程入境台灣/});
  const daily = page.getByRole('region',{name:'每日帳本'});

  await ledgerTab(page).click();
  await showOverview(page);
  for (const [title,intent] of [['牛肉風味泡麵','carry'],['果汁','local'],['日本酒','carry']]) {
    await checklist.getByRole('button',{name:'＋ 手動新增物品'}).click();
    await checklist.getByLabel('商品名稱').fill(title);
    await checklist.getByLabel('預計怎麼處理').selectOption(intent);
    await checklist.getByRole('button',{name:'儲存物品'}).click();
  }
  await expect(checklist.getByText(/查看包裝成分與配料包/)).toBeVisible();
  await expect(checklist.getByText(/先補品項與總數量/)).toBeVisible();
  await expect(checklist).toContainText('2 件待確認');

  await journeyTab(page).click();
  await expect(customsStation).toHaveAttribute('aria-label',/需留意 2 項/);
  await ledgerTab(page).click();
  await showDaily(page);
  await page.getByRole('button',{name:'記一筆'}).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByLabel('名稱').fill('便利商店收據');
  await sheet.getByLabel('金額',{exact:true}).fill('1200');
  await sheet.getByLabel('幣別（三碼）').fill('JPY');
  await sheet.getByText('更多：備註',{exact:false}).click();
  for (const title of ['牛肉風味泡麵','果汁','日本酒']) await sheet.getByRole('checkbox',{name:title}).check();
  await sheet.getByRole('button',{name:'記下這筆'}).click();
  const row = daily.getByRole('button',{name:/^編輯 便利商店收據/});
  await expect(row).toContainText('要帶回');

  await showOverview(page);
  await expect(page.getByLabel('各幣別支出合計')).toContainText('1200.00');
  await checklist.getByRole('button',{name:'編輯 牛肉風味泡麵'}).click();
  await checklist.getByLabel('預計怎麼處理').selectOption('leave');
  await checklist.getByRole('button',{name:'儲存物品'}).click();
  await expect(checklist).toContainText('1 件待確認');
  await expect(checklist.getByText('不攜帶 · 已連結支出')).toBeVisible();

  await journeyTab(page).click();
  await page.getByText('已儲存至本機',{exact:true}).waitFor();
  await page.reload();
  await expect(customsStation).toHaveAttribute('aria-label',/需留意 1 項/);
  await ledgerTab(page).click();
  await row.click();
  for (const title of ['牛肉風味泡麵','果汁','日本酒']) await expect(page.getByRole('dialog').getByRole('checkbox',{name:title})).toBeChecked();
  page.once('dialog',dialog=>dialog.accept());
  await page.getByRole('dialog').getByRole('button',{name:'刪除 便利商店收據'}).click();
  await expect(row).toHaveCount(0);
  await showOverview(page);
  await expect(checklist.getByRole('heading',{name:'牛肉風味泡麵'})).toBeVisible();
  await expect(checklist.getByText('不攜帶 · 未連結支出')).toBeVisible();
});

test('return check sums shopping in TWD and turns an undecided item into a declaration reminder', async ({page}) => {
  await page.goto('/');
  await page.getByLabel('目的地').fill('東京');
  await page.getByRole('button',{name:'建立旅程'}).click();
  await ledgerTab(page).click();
  await showOverview(page);
  const overview = page.locator('.ledger-overview');
  await overview.getByText('匯率估算（手動輸入）').click();
  await overview.getByLabel('原幣（三碼）').fill('JPY');
  await overview.getByLabel('目標幣（三碼）').fill('TWD');
  await overview.getByLabel('每 1 原幣的匯率').fill('0.21');
  await overview.getByLabel('匯率日期').fill('2026-11-25');
  await overview.getByLabel('匯率來源').fill('測試牌告');
  await overview.getByRole('button',{name:'儲存匯率'}).click();
  for (const [title,amount] of [['藥妝店',150000],['和牛',20000]]) {
    await page.getByRole('button',{name:'記一筆'}).click();
    const sheet = page.getByRole('dialog');
    await sheet.getByLabel('名稱').fill(title);
    await sheet.getByLabel('金額',{exact:true}).fill(String(amount));
    await sheet.getByLabel('幣別（三碼）').fill('JPY');
    await sheet.getByRole('group',{name:'分類'}).getByRole('button',{name:'購物'}).click();
    await sheet.getByRole('button',{name:'記下這筆'}).click();
  }
  await page.locator('.expense-risk-alert').getByRole('button',{name:'加入跨境檢核'}).click();

  await showOverview(page);
  const check = page.getByRole('region',{name:'回台入境前檢查'});
  await expect(check).toContainText('還沒決定要不要帶回（1）');
  await expect(check).toContainText('約 NT$35,700');
  await expect(check).toContainText('已超過申報門檻');
  await check.getByRole('button',{name:'和牛：會帶回'}).click();
  await expect(check).not.toContainText('還沒決定要不要帶回');
  await expect(check.getByRole('heading',{name:/動植物產品須申報/})).toBeVisible();
  await expect(check.getByRole('listitem').filter({hasText:'和牛'})).toBeVisible();
  await expect(check.getByRole('link',{name:'臺灣海關旅客申報須知'})).toHaveAttribute('href',/customs\.gov\.tw/);
});
