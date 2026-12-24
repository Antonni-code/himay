import { expect, type Page, test } from '@playwright/test';

let visitors = 0;
const scan = async (page: Page, url: string) => {
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': `203.0.115.${++visitors}` });
  await page.goto('/');
  await page.getByLabel('Web address').fill(url);
  await page.keyboard.press('Enter');
  await finished(page);
};
const finished = (page: Page) =>
  expect(page.getByRole('status')).toContainText('in our lab', { timeout: 40_000 });

test('the worst comes first, with a fix an agent can use', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await scan(page, 'http://shop.himay.test/');
  const first = page.locator('.findings').first().getByRole('button');
  await expect(first).toHaveCount(3);
  await expect(first.nth(0)).toContainText('Anyone can read a secret in app.js: Stripe secret key.');
  await expect(first.nth(1)).toContainText('An email address is sent to Google Analytics and metrics.test.');
  await expect(first.nth(2)).toContainText('One picture weighs 1.5 MB.');
  await first.nth(0).click();
  const finding = page.getByLabel('Finding', { exact: true });
  await expect(finding).toContainText('Confirmed by the recording');
  await finding.getByRole('button', { name: 'Copy fix for an agent' }).click();
  await expect(finding.getByRole('button', { name: 'Copied' })).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(JSON.parse(copied)).toMatchObject({
    page: 'http://shop.himay.test/',
    rule: 'exposed-key',
    certainty: 'confirmed',
    fix: { target: 'http://shop.himay.test/app.js, line 3' },
  });
  expect(copied).not.toContain('sk_live');
});

test('scanning again shows what a repair changed, also after a reload', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await scan(page, `http://shop.himay.test/repair/${Date.now() % 1e6}`);
  await expect(page.getByLabel('Since the last scan')).toBeHidden();
  await page.getByRole('button', { name: 'Scan again' }).click();
  await expect(page.locator('.app')).toHaveAttribute('data-phase', 'scanning');
  await finished(page);
  const since = page.getByLabel('Since the last scan');
  await expect(since.getByRole('listitem').filter({ hasText: 'Anyone can read a secret' })).toBeVisible();
  await expect(since.getByRole('listitem').filter({ hasText: 'An email address is sent' })).toBeVisible();
  await expect(since).toContainText(/downloaded\s*1\.\d MB to \d+ KB/);
  const words = await since.textContent();
  await page.reload();
  await expect(since).toHaveText(words ?? '');
  expect(errors).toEqual([]);
});
