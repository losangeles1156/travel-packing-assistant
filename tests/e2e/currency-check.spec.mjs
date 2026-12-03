import { test, expect } from '@playwright/test';

const ledgerTab = page => page.getByRole('button', { name: '消費與申報', exact: true });
const journeyTab = page => page.getByRole('button', { name: '路線', exact: true });
const total = page => page.locator('.ledger-sum strong');

async function addExpense(page, { title, amount, currency }) {
  await page.getByRole('button', { name: '記一筆' }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByLabel('金額', { exact: true }).fill(amount);
  await sheet.getByLabel('幣別（三碼）').fill(currency);
  await sheet.getByLabel('名稱').fill(title);
  await sheet.getByRole('button', { name: '記下這筆' }).click();
  await expect(sheet).toHaveCount(0);
}

test('entries saved as TWD on a trip abroad can be moved to the local currency in one go and pick up its rate', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('目的地').fill('熊本');
  await page.getByRole('button', { name: '建立旅程' }).click();
  await ledgerTab(page).click();

  await page.getByRole('button', { name: '記一筆' }).click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByLabel('幣別（三碼）')).toHaveValue('JPY');
  await sheet.getByLabel('幣別（三碼）').fill('TWD');
  await expect(sheet.getByText('這趟在國外，確定是新臺幣嗎？')).toBeVisible();
  await page.keyboard.press('Escape');

  await addExpense(page, { title: '太平燕午餐', amount: '1100', currency: 'TWD' });
  await addExpense(page, { title: '機場伴手禮', amount: '300', currency: 'TWD' });
  await addExpense(page, { title: '熊本城門票', amount: '800', currency: 'JPY' });
  await expect(total(page)).toHaveText('約 NT$1,400');

  const banner = page.getByRole('button', { name: /2 筆支出的幣別可能記錯/ });
  await expect(banner).toBeVisible();
  await banner.click();
  const check = page.getByRole('region', { name: '有些支出的幣別可能記錯了' });
  await expect(check).toContainText('舊版記帳表單預設是新臺幣');
  await page.getByRole('button', { name: '新增 JPY 匯率' }).click();
  const overview = page.locator('.ledger-overview');
  await expect(overview.getByLabel('原幣（三碼）')).toHaveValue('JPY');
  await overview.getByLabel('每 1 原幣的匯率').fill('0.21');
  await overview.getByLabel('匯率日期').fill('2026-11-28');
  await overview.getByLabel('匯率來源').fill('測試牌告');
  await overview.getByRole('button', { name: '儲存匯率' }).click();
  await expect(overview.getByText('套用到全部 1 筆 JPY 支出（含之前記的）', { exact: false })).toBeVisible();

  await check.getByRole('checkbox', { name: /機場伴手禮/ }).uncheck();
  await check.getByRole('button', { name: '把勾選的 1 筆改成 JPY' }).click();
  await expect(page.getByText('已把 1 筆改成 JPY，已套用你記錄的匯率。')).toBeVisible();
  await expect(total(page)).toHaveText('約 NT$699');
  await expect(check).toHaveCount(0);

  await journeyTab(page).click();
  await page.getByText('已儲存至本機', { exact: true }).waitFor();
  await page.reload();
  await ledgerTab(page).click();
  await expect(total(page)).toHaveText('約 NT$699');
  await expect(page.getByRole('button', { name: /幣別可能記錯/ })).toHaveCount(0);
});

test('a rate entered as 1 TWD = x JPY is turned around with one tap', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('目的地').fill('大阪');
  await page.getByRole('button', { name: '建立旅程' }).click();
  await ledgerTab(page).click();
  await addExpense(page, { title: '章魚燒', amount: '960', currency: 'JPY' });
  await page.getByRole('group', { name: '帳本檢視' }).getByRole('button', { name: '旅程總覽' }).click();
  const overview = page.locator('.ledger-overview');
  await overview.getByText('匯率估算（手動輸入）').click();
  await overview.getByLabel('原幣（三碼）').fill('TWD');
  await overview.getByLabel('目標幣（三碼）').fill('JPY');
  await overview.getByLabel('每 1 原幣的匯率').fill('4.8');
  await overview.getByLabel('匯率日期').fill('2026-11-28');
  await overview.getByLabel('匯率來源').fill('換匯收據');
  await overview.getByRole('button', { name: '儲存匯率' }).click();

  const check = page.getByRole('region', { name: '有些支出的幣別可能記錯了' });
  await expect(check).toContainText('你記的匯率是 1 TWD = 4.8 JPY');
  await check.getByRole('button', { name: '加上 1 JPY = 0.20833333 TWD' }).click();
  await expect(total(page)).toHaveText('約 NT$200');
  await expect(check).toHaveCount(0);
});
