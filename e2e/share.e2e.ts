import { readFile } from 'node:fs/promises';
import { expect, type Page, test } from '@playwright/test';

let visitors = 0;
const result = async (page: Page) => {
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': `203.0.116.${++visitors}` });
  await page.goto('/');
  await page.getByLabel('Web address').fill('http://shop.himay.test/');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status')).toContainText('in our lab', { timeout: 40_000 });
  await page.getByRole('button', { name: 'Share', exact: true }).press('Enter');
};
const saved = async (page: Page, button: string) => {
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: button }).click({ timeout: 90_000 });
  const file = await download;
  return { name: file.suggestedFilename(), bytes: await readFile(await file.path()) };
};

test('a result becomes a picture and a video, and nothing is uploaded', async ({ page }) => {
  test.setTimeout(150_000);
  await result(page);
  const sent: string[] = [];
  page.on('request', (request) => request.method() !== 'GET' && sent.push(request.url()));
  const sheet = page.getByLabel('Share', { exact: true }).and(page.locator('aside'));
  await expect(sheet).toBeFocused();

  const picture = await saved(page, 'Save the picture');
  expect(picture.name).toBe('himay.png');
  expect([picture.bytes.readUInt32BE(16), picture.bytes.readUInt32BE(20)]).toEqual([1080, 1350]);

  await expect(sheet).not.toContainText('Revoke the key first');
  await page.getByLabel("Show the site's name").check();
  await expect(sheet).toContainText('Revoke the key first');
  expect((await saved(page, 'Save the picture')).bytes.equals(picture.bytes)).toBe(false);

  await page.getByRole('button', { name: 'Video', exact: true }).click();
  await page.getByRole('button', { name: 'Make the video' }).click();
  await expect(page.getByRole('progressbar', { name: 'Making the video' })).toBeVisible();
  const video = await saved(page, 'Save the video');
  expect(video.name).toMatch(/^himay\.(?:mp4|webm)$/);
  expect(video.bytes.length).toBeGreaterThan(200_000);
  // Width and height as the video track itself states them.
  const at = video.bytes.lastIndexOf('avc1');
  if (video.name.endsWith('mp4'))
    expect([video.bytes.readUInt16BE(at + 28), video.bytes.readUInt16BE(at + 30)]).toEqual([1080, 1920]);
  expect(sent).toEqual([]);

  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await expect(page.getByRole('button', { name: 'Share', exact: true })).toBeFocused();
});

test('a browser that cannot make videos says so, and still makes the picture', async ({ page }) => {
  await page.addInitScript(() => Reflect.deleteProperty(window, 'VideoEncoder'));
  await result(page);
  await page.getByRole('button', { name: 'Video', exact: true }).click();
  await page.getByRole('button', { name: 'Make the video' }).click();
  await expect(page.getByText('This browser cannot make videos. The picture works here.')).toBeVisible();
  await page.getByRole('button', { name: 'Picture', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Save the picture' })).toBeVisible();
});
