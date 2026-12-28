import { expect, type Page, test } from '@playwright/test';

const SHOP = 'http://shop.himay.test/';
let visitors = 0;
const status = (page: Page) => page.getByRole('status');
const map = (page: Page) => page.getByRole('application');
const phase = (page: Page) => page.locator('.app').getAttribute('data-phase');
const frames = (page: Page) =>
  page.evaluate(() => (window as unknown as { himayFrames: number[] }).himayFrames.slice());

async function scan(page: Page, url: string, opened?: () => Promise<void>): Promise<void> {
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': `203.0.114.${++visitors}` });
  await page.goto('/');
  await opened?.();
  await page.getByLabel('Web address').fill(url);
  await page.keyboard.press('Enter');
}

const finished = (page: Page) => expect(status(page)).toContainText('in our lab', { timeout: 40_000 });

test('a person sees the page being taken apart, then the result', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await scan(page, '192.168.1.1');
  await expect(status(page)).toContainText('private network');
  await page.getByRole('button', { name: 'Try another address' }).click();
  await page.getByLabel('Web address').fill(SHOP);
  await page.keyboard.press('Enter');
  await expect(status(page)).toContainText('coming in', { timeout: 5000 });
  await expect(status(page)).toContainText('17 things', { timeout: 20_000 });
  await expect(status(page)).toContainText('in our lab');
  await expect(page.getByRole('link', { name: 'Save the report' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('a reload in the middle of a scan, or after it, loses nothing', async ({ page }) => {
  await scan(page, 'http://trap40.test/attack/busy');
  await expect(status(page)).toContainText('coming in');
  await page.waitForTimeout(2000);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Taking trap40.test apart' })).toBeVisible();
  const seen = async () => Number(await page.locator('.stat dd').first().textContent());
  await expect.poll(seen).toBeGreaterThan(5);
  await expect(status(page)).toContainText('Stopped early', { timeout: 40_000 });
  const words = await status(page).textContent();
  await page.reload();
  await expect(status(page)).toHaveText(words ?? '');
  await page.goto('/?s=AAAAAAAAAAAAAAAAAAAAAA');
  await expect(status(page)).toContainText('not here');
});

test('the keyboard reaches everything', async ({ page }) => {
  await scan(page, SHOP);
  await finished(page);
  await map(page).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.stage [aria-live]')).toContainText('The page itself. Page.');
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('.stage [aria-live]')).toContainText(/metrics|helper|Google/);
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Selected file')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByLabel('Selected file')).toBeHidden();
  await expect(map(page)).toBeFocused();
  await page.keyboard.press('3');
  await expect(page.getByRole('button', { name: 'Leaks' })).toHaveAttribute('aria-pressed', 'true');
  const leak = page.getByRole('button', { name: /^An email address is sent to/ });
  await leak.press('Enter');
  const finding = page.getByLabel('Finding', { exact: true });
  await expect(finding).toBeFocused();
  await finding.getByRole('button', { name: /collect/ }).press('Enter');
  await expect(page.getByLabel('Selected file')).toContainText(
    'em an email address, 24 characters, in the address',
  );
  await page.keyboard.press('Escape');
  await expect(finding).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(leak).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Leaks' })).toHaveAttribute('aria-pressed', 'false');
  const clock = page.getByLabel('Moment in the load');
  await clock.focus();
  await page.keyboard.press('Home');
  await expect(clock).toHaveValue('0');
  await page.getByRole('button', { name: 'List' }).press('Enter');
  await expect(page.getByRole('button', { name: 'app.js (leak)' })).toBeVisible();
  await expect(page.locator('.list tbody tr')).toHaveCount(17);
});

test('three hundred requests stay smooth, and drawing stops when nothing moves', async ({ page }) => {
  // Opening the page sets everything up and finds out what this computer can draw. That is not what is measured here.
  let from = 0;
  await scan(page, `${SHOP}crowd`, async () => {
    await page.waitForTimeout(6000);
    from = (await frames(page)).length;
  });
  await finished(page);
  const scanned = (await frames(page)).length;
  await page.getByRole('button', { name: 'Replay the load' }).click();
  await expect(page.getByRole('button', { name: 'Replay the load' })).toBeVisible({ timeout: 12_000 });
  const all = await frames(page);
  const part = (from: number, to: number, share: number) => {
    const cost = all.slice(from, to).sort((a, b) => a - b);
    return cost[Math.floor(cost.length * share)] ?? 0;
  };
  // During the scan the scanning browsers share this computer, and take it away for some milliseconds now and then.
  const [scan95, replay99] = [part(from, scanned, 0.95), part(scanned, all.length, 0.99)];
  console.log(`drawing 300 requests: scan p95 ${scan95} ms, replay p99 ${replay99} ms`);
  expect(scan95).toBeLessThan(8);
  expect(replay99).toBeLessThan(8);
  await page.waitForTimeout(3000);
  const { length } = await frames(page);
  await page.waitForTimeout(700);
  expect((await frames(page)).length).toBe(length);
});

test('with reduced motion everything is simply there', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await scan(page, SHOP);
  await finished(page);
  await page.getByRole('button', { name: 'Leaks' }).click();
  await page.waitForTimeout(1000);
  const { length } = await frames(page);
  await page.waitForTimeout(500);
  expect((await frames(page)).length).toBe(length);
});

test('a page that failed keeps its ball whole and says why', async ({ page }) => {
  await scan(page, 'http://nobody.himay-nowhere.test/');
  await expect.poll(() => phase(page), { timeout: 30_000 }).toBe('failed');
  await expect(status(page)).toContainText('No site answers to that name');
  await expect(page.getByRole('button', { name: 'Try another address' })).toBeVisible();
});
