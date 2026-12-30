import { expect, type Page, test } from '@playwright/test';

const status = (page: Page) => page.getByRole('status');
const SHOP = 'http://shop.himay.test/';

test('someone without an address opens the example, and it costs no scan', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (request) => asked.push(new URL(request.url()).pathname));
  await page.goto('/');
  await page.getByRole('button', { name: 'See an example' }).click();
  await expect(status(page)).toContainText('It loaded 41 things');
  await expect(page.getByText('a recording of our own demo shop')).toBeVisible();
  await expect(page.locator('.findings button').first()).toContainText('Anyone can read a secret');
  await expect(page.getByRole('button', { name: 'Scan again' })).toBeHidden();
  await page.reload();
  await expect(status(page)).toContainText('It loaded 41 things');
  expect(asked.filter((path) => path.startsWith('/api/scans'))).toEqual([]);
  await page.getByRole('button', { name: 'Scan your own site' }).click();
  await expect(page.getByLabel('Web address')).toBeFocused();
  // The example is not one of your scans.
  await expect(page.getByRole('button', { name: 'Forget earlier scans' })).toBeHidden();
});

test('an earlier scan is one press away, until someone forgets it', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Web address').fill(SHOP);
  await page.keyboard.press('Enter');
  await expect(status(page)).toContainText('in our lab', { timeout: 40_000 });
  const words = await status(page).textContent();
  await page.getByRole('button', { name: 'Himay, start again' }).click();
  await page.getByRole('button', { name: 'shop.himay.test just now' }).click();
  await expect(status(page)).toHaveText(words ?? '');
  // Only the name of the site stays on the device, and what was opened again can be scanned again.
  const kept = await page.evaluate(() => localStorage.getItem('himay-scans'));
  expect(Object.keys(JSON.parse(kept ?? '')[0])).toEqual(['id', 'host', 'at']);
  await expect(page.getByRole('button', { name: 'Scan again' })).toBeVisible();
  await page.getByRole('button', { name: 'Himay, start again' }).click();
  await page.getByRole('button', { name: 'Forget earlier scans' }).click();
  await expect(page.getByRole('button', { name: /shop\.himay\.test/ })).toBeHidden();
  await expect(page.getByRole('button', { name: 'See an example' })).toBeVisible();
});

test('an arrow says that a panel goes on, until someone scrolls', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/?s=example');
  const more = page.locator('.panel .more');
  await expect(more).toHaveAttribute('data-below', 'true');
  await more.locator('button').click();
  await expect
    .poll(() => page.locator('.panel .roll').evaluate((roll) => roll.scrollTop))
    .toBeGreaterThan(100);
  await expect(more).toHaveAttribute('data-below', 'false');
});
