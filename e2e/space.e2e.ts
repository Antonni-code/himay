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

const ball = { x: 480, y: 90, width: 420, height: 330 };

test('the drawing in space comes back after the graphics card has dropped it', async ({ page }) => {
  test.setTimeout(90_000);
  const app = page.locator('.app');
  await page.goto('/?draw=full');
  await expect(app).toHaveAttribute('data-flat', 'false', { timeout: 20_000 });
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

test('the ball gives way to a pointer and to a press, and lies still again', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/?draw=flat');
  await expect(page.locator('.app')).toHaveAttribute('data-flat', 'true');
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
  await atRest(page);
  const pressed = await page.screenshot({ clip: ball });
  expect(pressed.equals(hovered)).toBe(false);
  await page.mouse.up();
  await atRest(page);
  expect((await page.screenshot({ clip: ball })).equals(pressed)).toBe(false);
});

test('the ball is there, also when the browser cannot start a second thread', async ({ page }) => {
  await page.addInitScript(() => {
    class Broken {
      onerror?: () => void;
      constructor() {
        setTimeout(() => this.onerror?.(), 50);
      }
      postMessage() {}
      terminate() {}
    }
    Object.assign(window, { Worker: Broken });
  });
  await page.goto('/?draw=flat');
  await expect(page.locator('.app')).toHaveAttribute('data-flat', 'true');
  await atRest(page);
  /** How much neighbouring pixels in the middle of the ball differ. Paper is all the same. */
  const grain = await page.locator('canvas.flat').evaluate((canvas: HTMLCanvasElement) => {
    const { data } = (canvas.getContext('2d') as CanvasRenderingContext2D).getImageData(600, 220, 120, 80);
    let sum = 0;
    for (let at = 4; at < data.length; at += 4)
      sum += Math.abs((data[at] as number) - (data[at - 4] as number));
    return sum / (data.length / 4);
  });
  expect(grain).toBeGreaterThan(6);
});
