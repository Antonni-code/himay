import { expect, test } from '@playwright/test';

test('light and dark: follows the device, can be changed, and is remembered without a flash', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  const paper = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const dark = await paper();
  await page.getByRole('button', { name: 'Switch to light' }).click();
  await expect(page.getByRole('button', { name: 'Switch to dark' })).toBeVisible();
  expect(await paper()).not.toBe(dark);

  // The choice is there before anything of ours has run.
  await page.route(/\.js/, (route) => route.abort());
  await page.reload({ waitUntil: 'commit' });
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.look)).toBe('light');
  await page.unroute(/\.js/);

  // Back to what the device says: nothing is remembered any more, so it follows again.
  await page.reload();
  await page.getByRole('button', { name: 'Switch to dark' }).click();
  await expect.poll(() => page.evaluate(() => localStorage.length)).toBe(0);
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(page.getByRole('button', { name: 'Switch to dark' })).toBeVisible();
});

test('the tab, the home screen and shared links have a picture', async ({ request, page }) => {
  await page.goto('/');
  const links = await page
    .locator('link[rel~="icon"], link[rel="apple-touch-icon"], link[rel="manifest"]')
    .all();
  expect(links.length).toBe(4);
  for (const link of links) {
    const answer = await request.get((await link.getAttribute('href')) as string);
    expect(answer.status()).toBe(200);
  }
});

test('the code is one press away from the first screen, also on a phone', async ({ page }) => {
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/');
    const code = page.getByRole('link', { name: 'GitHub, read the code of Himay' });
    await expect(code).toHaveAttribute('href', 'https://github.com/Antonni-code/himay');
    // Nothing lies on top of it.
    await code.click({ trial: true });
  }
});

test('how much Himay is used is said without moving anything, and only where it is counted', async ({
  page,
}) => {
  const [title, used] = [page.getByRole('heading', { level: 1 }), page.locator('.used')];
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await expect(used).toHaveCount(0);
  // On a phone every line is needed for the field, so it is left out there.
  for (const width of [1440, 1000]) {
    await page.setViewportSize({ width, height: 844 });
    await page.unroute('/api/count');
    await page.reload();
    const before = await title.boundingBox();
    await page.route('/api/count', (route) =>
      route.fulfill({ json: { since: '2026-12-26', people: 12034, scans: 51200 } }),
    );
    await page.reload();
    await expect(used).toHaveText('12,034 people, 51,200 scans since 26 Dec 2026');
    expect(await title.boundingBox()).toEqual(before);
    const [box, ways] = [await used.boundingBox(), await page.locator('.ways').boundingBox()];
    expect((ways?.x ?? 0) + (ways?.width ?? 0)).toBeLessThanOrEqual(box?.x ?? 0);
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(width);
  }
});

test('what you may scan is said before the first scan, and makes room for a result', async ({ page }) => {
  for (const path of ['/', '/connect']) {
    await page.goto(path);
    await expect(page.getByText('Scan only sites you may scan.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Terms' })).toHaveAttribute('href', /DISCLAIMER\.md$/);
  }
  await page.goto('/?s=example');
  await expect(page.getByRole('status')).toContainText('in our lab');
  await expect(page.getByText('Scan only sites you may scan.')).toBeHidden();
});
