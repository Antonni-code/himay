import { expect, type Page, test } from '@playwright/test';

// Tests have no graphics card, so a small window and patience stand in for one.
test.use({ viewport: { width: 920, height: 560 } });

const app = (page: Page) => page.locator('.app');
const count = (page: Page) =>
  page.evaluate(() => (window as unknown as { himayFrames: number[] }).himayFrames.length);
const atRest = async (page: Page) => {
  let last = -1;
  await expect
    .poll(
      async () => {
        const [before, now] = [last, await count(page)];
        last = now;
        return now === before;
      },
      { intervals: [1500], timeout: 60_000 },
    )
    .toBe(true);
};
const example = async (page: Page, draw: 'full' | 'flat') => {
  await page.goto(`/?s=example&draw=${draw}`);
  await expect(page.getByRole('status')).toContainText('in our lab', { timeout: 20_000 });
  await atRest(page);
};
/** What the browser itself does to the picture behind a card. */
const blur = (page: Page, card: string) =>
  page.locator(card).evaluate((element) => getComputedStyle(element).backdropFilter);
const open = async (page: Page, company: string) => {
  await page.getByText('Who the page talks to').click();
  await page.locator('.owners button').filter({ hasText: company }).press('Enter');
  await expect(page.getByLabel('Company', { exact: true })).toBeVisible();
  await atRest(page);
};

test('the glass is drawn with the yarn: milky over a pale table, deep over a dark one', async ({ page }) => {
  test.setTimeout(150_000);
  await page.emulateMedia({ colorScheme: 'dark' });
  await example(page, 'full');
  await expect(app(page)).toHaveAttribute('data-soft', 'false');
  await expect(app(page)).toHaveAttribute('data-pale', 'false');
  expect(await blur(page, '.panel')).toBe('none');
  const ink = () => page.locator('.lens').evaluate((lens) => getComputedStyle(lens).color);
  const light = await ink();

  await open(page, 'metrics.example');
  await expect(app(page)).toHaveAttribute('data-pale', 'true');
  expect(await ink()).not.toBe(light);
  // The words went along with the glass, and have arrived.
  const words = page.locator('.sheet .roll');
  await expect(words).toHaveCSS('opacity', '1');
  await expect(words).toHaveCSS('transform', 'none');
  await page.keyboard.press('Escape');
  await expect(app(page)).toHaveAttribute('data-pale', 'false', { timeout: 20_000 });
});

test('a hand lights the glass, and drawing stops again', async ({ page }) => {
  test.setTimeout(120_000);
  await example(page, 'full');
  const clip = { x: 20, y: 90, width: 300, height: 300 };
  await page.mouse.move(600, 500);
  await atRest(page);
  const before = await page.screenshot({ clip });
  await page.mouse.move(160, 240, { steps: 3 });
  await atRest(page);
  expect((await page.screenshot({ clip })).equals(before)).toBe(false);
});

test('where the glass is not drawn, the browser blurs what is behind it', async ({ page }) => {
  await example(page, 'flat');
  await expect(app(page)).toHaveAttribute('data-soft', 'true');
  for (const card of ['.panel', '.time', '.lens', '.field'])
    expect(await blur(page, card)).toContain('blur(');
  // The one for the next step is a drop of honey, never see-through.
  await expect(page.locator('.go')).toHaveCSS('background-image', /^linear-gradient\(.*rgb\(255, 195, 77\)/);
  await page.goto('/connect');
  for (const step of await page.locator('.steps li').all())
    expect(await step.evaluate((element) => getComputedStyle(element).backdropFilter)).toContain('blur(');

  // On a phone cards scroll with the page, so there it is always the browser.
  await page.setViewportSize({ width: 390, height: 780 });
  await page.goto('/?draw=full');
  await expect(app(page)).toHaveAttribute('data-soft', 'true');
  expect(await blur(page, '.field')).toContain('blur(');
});

test('whoever does not want to look through things gets solid cards', async ({ page, context }) => {
  const browser = await context.newCDPSession(page);
  await browser.send('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }],
  });
  await example(page, 'flat');
  expect(await blur(page, '.panel')).toBe('none');
  await expect(page.locator('.panel')).toHaveCSS('background-image', 'none');
});
