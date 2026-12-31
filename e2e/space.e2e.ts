import { expect, type Page, test } from '@playwright/test';

// Tests have no graphics card, so a small window and patience stand in for one.
test.use({ viewport: { width: 920, height: 560 } });

let visitors = 0;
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
/** The example is a scan that was already made, so nothing has to be waited for. */
const example = async (page: Page, draw: 'full' | 'flat') => {
  await page.goto(`/?s=example&draw=${draw}`);
  await expect(page.getByRole('status')).toContainText('in our lab', { timeout: 20_000 });
  await atRest(page);
};
/** Looks for the ball of a company by going over the table until the pointer says that there is one. */
const findBall = async (page: Page, from = { x: 440, y: 90 }) => {
  for (let y = from.y; y < 440; y += 22)
    for (let x = from.x; x < 900; x += 22) {
      await page.mouse.move(x, y);
      if (await page.locator('canvas.flat').evaluate((canvas) => canvas.style.cursor === 'pointer'))
        return { x: x + 6, y: y + 6 };
    }
  throw new Error('no ball on the table');
};
const clip = { x: 420, y: 84, width: 490, height: 370 };

test('yarn is drawn in space, a hand takes a ball along, and drawing stops', async ({ page }) => {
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
  await expect(app(page)).toHaveAttribute('data-flat', 'false');

  const before = await page.screenshot({ clip });
  const { x, y } = await findBall(page, { x: 640, y: 250 });
  await page.mouse.down();
  await page.mouse.move(x + 90, y + 60, { steps: 4 });
  await page.waitForTimeout(1500);
  const taken = await page.screenshot({ clip });
  expect(taken.equals(before)).toBe(false);
  await page.mouse.up();
  await atRest(page);
  expect((await page.screenshot({ clip })).equals(taken)).toBe(false);
  // It was thrown, not pressed.
  await expect(page.getByLabel('Company', { exact: true })).toHaveCount(0);
  expect(problems.filter((text) => !/GPU stall|swiftshader/i.test(text))).toEqual([]);
});

test('a browser without WebGL2 gets the flat table, with everything on it', async ({ page }) => {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...given: unknown[]) {
      return given[0] === 'webgl2' ? null : Reflect.apply(real, this, given);
    } as typeof real;
  });
  await page.goto('/?s=example');
  await expect(app(page)).toHaveAttribute('data-flat', 'true');
  await expect(page.getByRole('status')).toContainText('in our lab');
  await atRest(page);
  await findBall(page);
});

test('a ball that is pressed opens its company, and Escape or the table beside it closes it', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await example(page, 'flat');
  const company = page.getByLabel('Company', { exact: true });
  const { x, y } = await findBall(page);
  await page.mouse.click(x, y);
  await expect(company).toBeVisible();
  await expect(company).toContainText(/\d+ files?, .+ in all/);
  await page.keyboard.press('Escape');
  await expect(company).toBeHidden();
  // Whoever came with the mouse sees no frame around the page. A key that moves something brings it.
  const table = page.locator('.stage canvas.flat');
  await expect(table).toBeFocused();
  await expect(table).toHaveCSS('outline-style', 'none');
  await page.keyboard.press('ArrowRight');
  await expect(table).toHaveCSS('outline-style', 'solid');
  // The names in the result do the same as the balls, for a keyboard.
  await page.getByText('Who the page talks to').click();
  await page.locator('.owners button').filter({ hasText: 'metrics.example' }).press('Enter');
  await expect(company.getByRole('heading', { level: 2 })).toHaveText('metrics.example');
  await atRest(page);
  await page.mouse.click(430, 440);
  await expect(company).toBeHidden();
});

test('the drawing in space comes back after the graphics card has dropped it', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/?draw=full');
  await expect(app(page)).toHaveAttribute('data-flat', 'false', { timeout: 20_000 });
  await page.evaluate(() => {
    const seen: string[] = [];
    const watch = document.querySelector('.app') as HTMLElement;
    new MutationObserver(() => seen.push(watch.dataset.flat ?? '')).observe(watch, {
      attributeFilter: ['data-flat'],
    });
    Object.assign(window, { seen });
    const canvas = document.querySelector('.deep canvas') as HTMLCanvasElement;
    canvas.dataset.old = 'true';
    canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
  });
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { seen: string[] }).seen), { timeout: 40_000 })
    .toEqual(['true', 'false']);
  await expect(page.locator('.deep canvas')).toHaveCount(1);
  await expect(page.locator('.deep canvas[data-old]')).toHaveCount(0);
});

test('the whole ball rolls under a pointer, and lies still again', async ({ page }) => {
  test.setTimeout(90_000);
  const ball = { x: 480, y: 90, width: 420, height: 330 };
  await page.goto('/?draw=flat');
  await expect(app(page)).toHaveAttribute('data-flat', 'true');
  await page.mouse.move(300, 60);
  await atRest(page);
  const untouched = await page.screenshot({ clip: ball });
  expect((await page.screenshot({ clip: ball })).equals(untouched)).toBe(true);
  await page.mouse.move(640, 200);
  await page.mouse.move(690, 230, { steps: 4 });
  await atRest(page);
  const hovered = await page.screenshot({ clip: ball });
  expect(hovered.equals(untouched)).toBe(false);
  await page.mouse.down();
  await page.mouse.move(740, 280, { steps: 4 });
  await page.mouse.up();
  await atRest(page);
  expect((await page.screenshot({ clip: ball })).equals(hovered)).toBe(false);
});

test('the first words are there before anything is drawn, also for a reader that runs no scripts', async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/');
  const title = page.getByRole('heading', { level: 1 });
  await expect(title).toHaveText('Who else is in here?');
  await expect(title).toHaveCSS('opacity', '1');
  await context.close();
});
