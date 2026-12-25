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
