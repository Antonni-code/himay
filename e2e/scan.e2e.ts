import { execFileSync } from 'node:child_process';
import { type APIRequestContext, expect, test } from '@playwright/test';
import { PLANTED } from '../apps/demo/src/pages.ts';
import { Report } from '../packages/schema/src/index.ts';

const SHOP = 'http://shop.himay.test/';
let visitors = 0;
const visitor = () => ({ 'x-forwarded-for': `203.0.113.${++visitors}` });

const ask = (request: APIRequestContext, url: string, headers = visitor()) =>
  request.post('/api/scans', { data: { url }, headers });

async function finish(request: APIRequestContext, id: string, reader: string): Promise<Report> {
  const headers = { authorization: `Bearer ${reader}` };
  await expect
    .poll(async () => (await (await request.get(`/api/scans/${id}`, { headers })).json()).status, {
      timeout: 40_000,
    })
    .not.toMatch(/queued|running/);
  return Report.parse(await (await request.get(`/api/scans/${id}`, { headers })).json());
}

test('the demo shop gives a complete report, and none of its secrets stay behind', async ({
  playwright,
  baseURL,
}) => {
  const request = await playwright.request.newContext({ baseURL });
  const typed = `typed${'8Kd'.repeat(7)}`;
  const { id, reader } = await (await ask(request, `${SHOP}?reset=${typed}`)).json();
  const report = await finish(request, id, reader);

  expect(report).toMatchObject({
    status: 'complete',
    failure: null,
    limits: [],
    url: `${SHOP}?reset={token}`,
  });
  expect(report.facts.map(({ kind }) => kind)).toEqual(expect.arrayContaining(['exposed-key', 'source-map']));
  const collect = report.requests.find(({ url }) => url.includes('/collect'));
  expect(collect?.sent).toContainEqual(expect.objectContaining({ name: 'em', kind: 'email' }));
  expect(report.requests.find(({ host }) => host === 'metrics.shop.himay.test')?.owner).toMatchObject({
    via: 'dns-alias',
  });
  expect(report.requests.find(({ url }) => url.endsWith('/hello'))?.initiator).toBeTruthy();
  expect(report.contacts.every(({ explained }) => explained)).toBe(true);
  expect(report.vitals?.lcp).toBeGreaterThan(0);

  const compose = (process.env.HIMAY_COMPOSE ?? 'compose.yml,compose.demo.yml,compose.attack.yml')
    .split(',')
    .flatMap((file) => ['-f', file]);
  const run = (...args: string[]) =>
    execFileSync('docker', ['compose', '--project-directory', '.', ...compose, ...args], {
      maxBuffer: 256_000_000,
    }).toString();
  const database = run('exec', '-T', 'postgres', 'pg_dump', '-U', 'himay', 'himay');
  const logs = run('logs', 'web', 'worker', 'egress', 'browser', 'postgres');
  expect(database).toContain(id);
  expect(logs).toContain(id);
  for (const secret of [...Object.values(PLANTED), typed]) {
    for (const [place, text] of Object.entries({ report: JSON.stringify(report), database, logs })) {
      expect(text.includes(secret), `a planted value is in the ${place}`).toBe(false);
      expect(text.includes(encodeURIComponent(secret)), `a planted value is in the ${place}`).toBe(false);
    }
  }
});

test('a scan belongs to whoever started it', async ({ playwright, baseURL }) => {
  const owner = await playwright.request.newContext({ baseURL });
  const stranger = await playwright.request.newContext({ baseURL });
  const { id } = await (await ask(owner, SHOP)).json();
  expect((await owner.get(`/api/scans/${id}`)).status()).toBe(200);
  expect((await stranger.get(`/api/scans/${id}`)).status()).toBe(404);
  expect((await stranger.get(`/api/scans/${id}/events`)).status()).toBe(404);
  expect(
    (
      await stranger.get(`/api/scans/${id}`, { headers: { authorization: `Bearer ${'A'.repeat(22)}` } })
    ).status(),
  ).toBe(404);
});

test('the live stream resumes after the last event it delivered', async ({ playwright, baseURL }) => {
  const request = await playwright.request.newContext({ baseURL });
  const { id, reader } = await (await ask(request, SHOP)).json();
  await finish(request, id, reader);
  const seqs = async (from: number) => {
    const text = await (
      await request.get(`/api/scans/${id}/events`, { headers: { 'last-event-id': String(from) } })
    ).text();
    return [...text.matchAll(/^id: (\d+)$/gm)].map((match) => Number(match[1]));
  };
  const all = await seqs(0);
  expect(all).toEqual(all.map((_, index) => index + 1));
  expect(await seqs(10)).toEqual(all.slice(10));
});

test('one at a time, five a minute, JSON only', async ({ playwright, baseURL }) => {
  const request = await playwright.request.newContext({ baseURL });
  const me = visitor();
  for (let turn = 0; turn < 5; turn++) {
    const { id, reader } = await (await ask(request, 'http://private.himay.test/', me)).json();
    if (turn === 0) {
      const second = await ask(request, SHOP, me);
      expect([second.status(), (await second.json()).error]).toEqual([429, 'one-at-a-time']);
    }
    await finish(request, id, reader);
  }
  const sixth = await ask(request, SHOP, me);
  expect([sixth.status(), (await sixth.json()).error]).toEqual([429, 'too-many']);
  expect((await ask(request, SHOP)).status()).toBe(202);
  expect((await request.post('/api/scans', { form: { url: SHOP } })).status()).toBe(415);
});

test('a person sees the page being taken apart, then the result', async ({ page }) => {
  await page.setExtraHTTPHeaders(visitor());
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await page.getByLabel('Web address').fill('192.168.1.1');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status')).toContainText('private network');
  await page.getByLabel('Web address').fill(SHOP);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status')).toContainText('requests so far', { timeout: 5000 });
  await expect(page.getByRole('status')).toContainText('17 requests', { timeout: 20_000 });
  await expect(page.getByRole('status')).toContainText('in our lab');
  await expect(page.getByRole('link', { name: 'Open the report as JSON' })).toBeVisible();
  expect(errors).toEqual([]);
});
