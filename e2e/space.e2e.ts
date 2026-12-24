import { expect, type Page, test } from '@playwright/test';

// Tests have no graphics card, so a small window and patience stand in for one.
test.use({ viewport: { width: 920, height: 560 } });

let visitors = 0;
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

test('thread and glass are drawn in space, a hand turns them, and drawing stops', async ({ page }) => {
  test.setTimeout(150_000);
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => message.type() === 'warning' && problems.push(message.text()));
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': `203.0.117.${++visitors}` });
  await page.goto('/?draw=full');
  await page.getByLabel('Web address').fill('http://shop.himay.test/');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status')).toContainText('in our lab', { timeout: 60_000 });
  await atRest(page);
  await expect(page.locator('.app')).toHaveAttribute('data-soft', 'false');
  await expect(page.locator('.app')).toHaveAttribute('data-flat', 'false');

  const clip = { x: 420, y: 90, width: 480, height: 360 };
  const before = await page.screenshot({ clip });
  await page.mouse.move(700, 260);
  await page.mouse.down();
  await page.mouse.move(800, 280, { steps: 3 });
  await page.mouse.up();
  await atRest(page);
  expect((await page.screenshot({ clip })).equals(before)).toBe(false);
  expect(problems.filter((text) => !/GPU stall|swiftshader/i.test(text))).toEqual([]);
});

test('a browser without WebGL2 gets the flat map and its own glass', async ({ page }) => {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...given: unknown[]) {
      return given[0] === 'webgl2' ? null : Reflect.apply(real, this, given);
    } as typeof real;
  });
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': `203.0.117.${++visitors}` });
  await page.goto('/');
  await expect(page.locator('.app')).toHaveAttribute('data-flat', 'true');
  await page.getByLabel('Web address').fill('http://shop.himay.test/');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status')).toContainText('in our lab', { timeout: 40_000 });
  const blur = await page.locator('.panel').evaluate((panel) => getComputedStyle(panel).backdropFilter);
  expect(blur).toContain('blur');
});
