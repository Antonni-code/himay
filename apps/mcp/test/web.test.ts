import { findingsIn } from '@himay/rules';
import type { Report } from '@himay/schema';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { expect, test } from 'vitest';
import { app, key } from '../../../packages/rules/test/cases.ts';
import { page } from '../../../packages/rules/test/make.ts';
import { serveMcp } from '../src/web.ts';

const ID = 'a'.repeat(22);
const made = page([app], key('Supabase secret key'));
const report: Report = { ...made, id: ID, findings: findingsIn(made) };

/** The API behind it: a scan belongs to the key it was started with. */
function himay() {
  let owner = '';
  const calls: string[] = [];
  const get: typeof fetch = async (input, init) => {
    const who = new Headers(init?.headers).get('authorization') ?? '';
    calls.push(`${init?.method ?? 'GET'} ${new URL(String(input)).pathname}`);
    if (init?.method === 'POST') {
      owner = who;
      return Response.json({ id: ID }, { status: 202 });
    }
    return who === owner ? Response.json(report) : Response.json({ error: 'not-found' }, { status: 404 });
  };
  return { get, calls };
}

const connected = async (get: typeof fetch) => {
  const client = new Client({ name: 'test', version: '1' });
  const transport = new StreamableHTTPClientTransport(new URL('https://himay.example/mcp'), {
    fetch: async (url, init) => serveMcp(new Request(String(url), init as RequestInit), get, 1),
  });
  await client.connect(transport);
  return client;
};

type Launch = { answer: string; reason: string; next: string; scan_id: string; fix_first: { why: string }[] };

test('an agent asks over the web whether a site can go online', async () => {
  const { get } = himay();
  const client = await connected(get);
  const { tools } = await client.listTools();
  expect(tools.map(({ name }) => name)).toContain('check_before_launch');
  const ask = async (args: Record<string, unknown>) =>
    (await client.callTool({ name: 'check_before_launch', arguments: args })).structuredContent as Launch;
  const first = await ask({ url: 'https://shop.example/' });
  expect(first).toMatchObject({ answer: 'stop', reason: 'Not yet. Fix 1 thing before anyone visits.' });
  expect(first.fix_first[0]?.why).toContain('It opens your whole database');
  expect(first.next).toContain('cancel it at its service');
  // The id is all an agent needs, also in another conversation.
  const later = await connected(get);
  const again = await later.callTool({ name: 'get_findings', arguments: { scan_id: first.scan_id } });
  expect(again.isError).toBeFalsy();
});

test('without its key an id opens nothing', async () => {
  const { get } = himay();
  const client = await connected(get);
  await client.callTool({ name: 'scan_url', arguments: { url: 'https://shop.example/' } });
  for (const scan_id of [ID, `${ID}.${'b'.repeat(22)}`]) {
    const { isError, content } = await client.callTool({ name: 'get_findings', arguments: { scan_id } });
    expect(isError).toBe(true);
    expect(JSON.stringify(content)).toContain('belongs to someone else');
  }
});

const post = (body: unknown, headers = {}, method = 'POST') =>
  serveMcp(
    new Request('https://himay.example/mcp', {
      method,
      headers: {
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
        ...headers,
      },
      ...(method === 'POST' && { body: typeof body === 'string' ? body : JSON.stringify(body) }),
    }),
    himay().get,
    1,
  );
const call = (method: string) => ({ jsonrpc: '2.0', id: 1, method, params: {} });

test('refuses web pages, long letters, many questions at once and open lines', async () => {
  for (const origin of ['https://evil.example', 'null'])
    expect((await post(call('ping'), { origin })).status).toBe(403);
  expect((await post(call('ping'), { 'content-type': 'text/plain' })).status).toBe(415);
  expect((await post(`"${'x'.repeat(20_000)}"`)).status).toBe(413);
  expect((await post('{')).status).toBe(400);
  expect((await post([call('tools/list'), call('tools/list')])).status).toBe(400);
  for (const method of ['subscriptions/listen', 'events/stream', 'resources/list', 'toString'])
    expect((await post(call(method))).status).toBe(400);
  expect((await post(null, {}, 'GET')).status).toBe(405);
  const person = await post(null, { accept: 'text/html' }, 'GET');
  expect([person.status, person.headers.get('location')]).toEqual([302, '/connect']);
});
