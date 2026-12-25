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
  await expect(finding).toContainText('Himay saw this happen');
  await expect(finding).toContainText('strangers can act as you');
  const copied = async (name: string) => {
    await finding.getByRole('button', { name }).click();
    await expect(finding.getByRole('button', { name: 'Copied' })).toBeVisible();
    const text = await page.evaluate(() => navigator.clipboard.readText());
    expect(text).toContain('http://shop.himay.test/app.js, line 3');
    expect(text).not.toContain('sk_live');
    return text;
  };
  expect(await copied('Copy for my AI')).toContain('Remind me to cancel the old one');
  await finding.getByRole('button', { name: 'My developer' }).click();
  expect(await copied('Copy the message')).toContain('Why it matters: ');
  // Who fixes it is asked once.
  await first.nth(1).click();
  await expect(finding.getByRole('button', { name: 'My developer' })).toHaveAttribute('aria-pressed', 'true');

  // Several at once, for whoever builds with AI.
  await page.getByRole('button', { name: 'Copy all 3 fixes for my AI' }).click();
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('Problem 3: ');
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
