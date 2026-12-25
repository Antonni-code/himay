import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { expect, test } from '@playwright/test';

const server = process.env.HIMAY_URL ?? 'http://localhost:3000';
/** Each file here comes from an address of its own, because one address gets five scans a minute. */
const from = { 'x-forwarded-for': '203.0.113.77' };

type Entry = { rule: string; why: string };
type Launch = { answer: string; reason: string; fix_first: Entry[]; look_at: Entry[]; scan_id: string };

test('an agent connects with one address and hears "stop" before an unfinished app goes out', async () => {
  const client = new Client({ name: 'e2e', version: '1' });
  await client.connect(
    new StreamableHTTPClientTransport(new URL('/mcp', server), { requestInit: { headers: from } }),
  );
  const ask = async (url: string) => {
    const reply = await client.callTool({ name: 'check_before_launch', arguments: { url } });
    expect(reply.isError, JSON.stringify(reply.content)).toBeFalsy();
    return reply.structuredContent as Launch;
  };
  const first = await ask('http://shop.himay.test/afternoon');
  expect(first.answer).toBe('stop');
  expect(first.fix_first.map(({ rule }) => rule).sort()).toEqual([
    'dev-build',
    'exposed-key',
    'not-encrypted',
    'own-computer',
  ]);
  expect(JSON.stringify(first)).not.toContain('eyJ');

  const inside = await client.callTool({
    name: 'check_before_launch',
    arguments: { url: 'http://127.0.0.1:5432/' },
  });
  expect(inside.isError).toBe(true);
  await client.close();
});

test('a page in a browser cannot ask in the name of its visitor', async ({ request }) => {
  const reply = await request.post('/mcp', {
    headers: { ...from, origin: 'http://localhost:3000' },
    data: { jsonrpc: '2.0', id: 1, method: 'tools/list' },
  });
  expect(reply.status()).toBe(403);
});

test('a person finds the line for their tool and copies it', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  await page.getByRole('link', { name: 'Connect your AI' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your AI checks it before anyone visits');
  const copied = () => page.evaluate(() => navigator.clipboard.readText());
  await page.getByRole('button', { name: 'Copy the line' }).click();
  await expect(page.getByText('Copied')).toBeVisible();
  expect(await copied()).toBe(`claude mcp add --transport http himay ${new URL('/mcp', page.url())}`);
  await page.getByRole('button', { name: 'Cursor' }).click();
  await page.getByRole('button', { name: 'Copy for the file' }).click();
  await expect(page.getByText('Copied')).toBeVisible();
  expect(JSON.parse(await copied()).mcpServers.himay.url).toBe(`${new URL('/mcp', page.url())}`);
  // Who opens the address for agents ends up here too.
  await page.goto('/mcp');
  await expect(page).toHaveURL(/\/connect$/);
  await page.getByRole('link', { name: 'Himay, to the start' }).click();
  await expect(page.getByLabel('Web address')).toBeVisible();
});
