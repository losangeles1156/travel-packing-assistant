import { test, expect } from '@playwright/test';
import { openCheckpoint } from './route.mjs';

const ledgerTab = page => page.getByRole('button', { name: '消費與申報', exact: true });
const journeyTab = page => page.getByRole('button', { name: '路線', exact: true });
const showOverview = page => page.getByRole('group', { name: '帳本檢視' }).getByRole('button', { name: '旅程總覽' }).click();

async function addExpense(page, { title, amount, category, payment }) {
  await page.getByRole('button', { name: '記一筆' }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByLabel('金額', { exact: true }).fill(amount);
  await sheet.getByLabel('幣別（三碼）').fill('JPY');
  await sheet.getByLabel('名稱').fill(title);
  if (category) await sheet.getByRole('group', { name: '分類' }).getByRole('button', { name: category, exact: true }).click();
  if (payment) await sheet.getByRole('group', { name: '付款方式' }).getByRole('button', { name: payment, exact: true }).click();
  await sheet.getByRole('button', { name: '記下這筆' }).click();
  await expect(sheet).toHaveCount(0);
}

async function moveTo(page, isoDate) {
  await journeyTab(page).click();
  await page.getByText('已儲存至本機', { exact: true }).waitFor();
  await page.clock.setFixedTime(new Date(`${isoDate}T10:00:00`));
  await page.reload();
}

test('the journey page walks from the return day into a post-trip wrap-up that persists', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-28T10:00:00'));
  await page.goto('/');
  await page.getByLabel('目的地').fill('熊本');
  await page.getByRole('button', { name: '建立旅程' }).click();
  const hero = page.getByRole('region', { name: '目前旅程' });
  await expect(hero).toContainText('旅途中・11.28');
  await expect(page.getByRole('button', { name: /^T02 機場與航班，/ })).toBeVisible();

  await ledgerTab(page).click();
  await addExpense(page, { title: '燒肉晚餐', amount: '8600', category: '餐飲', payment: '信用卡' });
  await addExpense(page, { title: '和牛', amount: '20000', category: '購物', payment: '信用卡' });
  await page.locator('.expense-risk-alert').getByRole('button', { name: '加入跨境檢核' }).click();

  await moveTo(page, '2026-12-02');
  await expect(hero).toContainText('今天回程・12.02');
  await expect(page.getByRole('button', { name: /^T05 回程入境台灣，有風險 1 項/ })).toBeVisible();
  await openCheckpoint(page, '回程入境台灣');
  const returnDay = page.getByRole('region', { name: '回家前最後確認' });
  await expect(page.getByText('肉製品：帶回要走紅線申報並接受檢疫。')).toBeVisible();
  await expect(returnDay).toContainText('今天還沒有記帳');
  await page.getByRole('button', { name: '和牛：會帶回' }).click();
  await expect(page.getByText('會帶回：入境時走紅線（應申報檯）。')).toBeVisible();
  await expect(page.getByRole('button', { name: '和牛：改成不帶回' })).toBeVisible();

  await moveTo(page, '2026-12-03');
  await expect(hero).toContainText('旅程已結束');
  await expect(page.getByRole('button', { name: /^T05 回程入境台灣，已通過 12\.02/ })).toBeVisible();
  await openCheckpoint(page, '回家後');
  const wrapUp = page.getByRole('region', { name: '旅後整理' });
  await expect(returnDay).toHaveCount(0);
  await expect(wrapUp).toContainText('2 / 5 完成');
  await expect(wrapUp).toContainText('2 筆 JPY 支出還沒有換成新臺幣的匯率');
  await expect(wrapUp).toContainText('這趟沒有記錄航班變動');

  await wrapUp.getByRole('button', { name: '去補匯率' }).click();
  await expect(page.getByRole('group', { name: '帳本檢視' }).getByRole('button', { name: '旅程總覽' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.ledger-kicker')).toContainText('已結束');
  const overview = page.locator('.ledger-overview');
  await overview.getByText('匯率估算（手動輸入）').click();
  await overview.getByLabel('原幣（三碼）').fill('JPY');
  await overview.getByLabel('每 1 原幣的匯率').fill('0.21');
  await overview.getByLabel('匯率日期').fill('2026-12-03');
  await overview.getByLabel('匯率來源').fill('測試牌告');
  await overview.getByRole('button', { name: '儲存匯率' }).click();

  await openCheckpoint(page, '回家後');
  await expect(wrapUp).toContainText('3 / 5 完成');
  await expect(wrapUp).toContainText('2 筆信用卡支出（JPY 28,600），已對上 0 筆');
  await wrapUp.getByRole('button', { name: '開始對帳' }).click();
  const sheet = page.getByRole('dialog', { name: '信用卡對帳' });
  await expect(sheet).toContainText('≈ NT$1,806');
  await sheet.getByRole('checkbox', { name: /燒肉晚餐/ }).check();
  await expect(sheet.getByRole('status')).toContainText('已對上 1 / 2 筆');
  await sheet.getByRole('checkbox', { name: /和牛/ }).check();
  await sheet.getByRole('button', { name: '全部對完了' }).click();
  await expect(sheet).toHaveCount(0);
  await expect(wrapUp).toContainText('4 / 5 完成');

  const download = page.waitForEvent('download');
  await wrapUp.getByRole('button', { name: '下載備份' }).click();
  expect((await download).suggestedFilename()).toMatch(/^travel-packing-backup-.*\.json$/);
  await expect(wrapUp.getByRole('heading', { name: '旅後整理完成' })).toBeVisible();
  await expect(page.getByRole('region', { name: '這趟的結算' })).toContainText('約 NT$6,006');

  await page.getByText('已儲存至本機', { exact: true }).waitFor();
  await page.reload();
  await expect(wrapUp.getByRole('heading', { name: '旅後整理完成' })).toBeVisible();
  await wrapUp.getByText('查看整理項目').click();
  await expect(wrapUp).toContainText('2 筆信用卡支出（JPY 28,600），已對上 2 筆');
});

test('reconciling can be closed by hand and a new trip starts from the wrap-up', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-28T10:00:00'));
  await page.goto('/');
  await page.getByLabel('目的地').fill('首爾');
  await page.getByRole('button', { name: '建立旅程' }).click();
  await ledgerTab(page).click();
  await addExpense(page, { title: '咖啡', amount: '600', category: '餐飲', payment: '信用卡' });

  await moveTo(page, '2026-12-05');
  await openCheckpoint(page, '回家後');
  const wrapUp = page.getByRole('region', { name: '旅後整理' });
  await wrapUp.getByRole('button', { name: '標記已對完' }).click();
  await expect(wrapUp).toContainText('3 / 5 完成');
  await wrapUp.getByRole('button', { name: '改回未完成' }).click();
  await expect(wrapUp).toContainText('2 / 5 完成');

  await page.getByRole('button', { name: '開始規劃下一趟' }).click();
  await expect(page.getByLabel('目的地')).toBeVisible();
  await expect(page.getByText('首爾', { exact: false }).first()).toBeVisible();
  await expect(page.getByText('已結束', { exact: false }).first()).toBeVisible();
});
