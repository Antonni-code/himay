import { mkdtemp, readFile, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { clean, createClient, jsonForScreens, keyFor, plain } from '../src/index.ts';

const key = 'k'.repeat(22);
type Answer = [status: number, body: unknown];
const answering = (...answers: Answer[]) => {
  const asked: { url: string; auth: string | null }[] = [];
  const fetch = async (url: string | URL | Request, init?: RequestInit) => {
    asked.push({ url: String(url), auth: new Headers(init?.headers).get('authorization') });
    const [status, body] = answers.shift() ?? [500, { error: 'internal' }];
    return Response.json(body, { status });
  };
  return {
    asked,
    client: createClient({
      server: 'http://himay.test/',
      key,
      fetch: fetch as typeof globalThis.fetch,
      pause: 1,
    }),
  };
};

test('one key per server, kept in a file only its owner can read', async () => {
  const file = join(await mkdtemp(join(tmpdir(), 'himay-')), 'himay', 'keys.json');
  const first = await keyFor('http://one.test', file);
  expect(first).toMatch(/^[\w-]{22}$/);
  expect(await keyFor('http://two.test', file)).not.toBe(first);
  expect(await keyFor('http://one.test', file)).toBe(first);
  expect((await stat(file)).mode & 0o777).toBe(0o600);
});

test('a broken key file is never overwritten', async () => {
  const file = join(await mkdtemp(join(tmpdir(), 'himay-')), 'keys.json');
  await writeFile(file, '{ "http://one.test": ');
  await expect(keyFor('http://one.test', file)).rejects.toThrow();
  expect(await readFile(file, 'utf8')).toBe('{ "http://one.test": ');
});

test('the scan is started and read with the same key', async () => {
  const { client, asked } = answering([202, { id: 'x' }], [200, { status: 'running' }]);
  expect(await client.start('https://shop.example')).toBe('x');
  expect(await client.wait('x', { most: 0 })).toBeNull();
  expect(asked.map(({ auth }) => auth)).toEqual([`Bearer ${key}`, `Bearer ${key}`]);
  expect(asked[1]?.url).toBe('http://himay.test/api/scans/x');
});

test('refusals come back as sentences', async () => {
  await expect(answering([422, { error: 'private' }]).client.start('http://10.0.0.1')).rejects.toThrow(
    'That address is on a private network.',
  );
  await expect(answering([429, { error: 'too-many' }]).client.start('https://a.example')).rejects.toThrow(
    'Wait a minute',
  );
  await expect(answering([404, { error: 'not-found' }]).client.read('x')).rejects.toThrow(
    'That scan is not here.',
  );
  await expect(answering([200, { status: 'running' }]).client.finished('x')).rejects.toThrow('still running');
});

test('a server that is not there is named, with what to do', async () => {
  const fetch = () => Promise.reject(new TypeError('fetch failed'));
  await expect(
    createClient({ server: 'http://himay.test', key, fetch }).start('https://a.example'),
  ).rejects.toThrow('No Himay answers at http://himay.test. Start it with "docker compose up"');
});

test('text from a page cannot steer a terminal or hide words', () => {
  const nasty = 'a\u001b[2Jb\u009bc\u202ed\u200be\u{e0041}f\ng';
  expect(plain(nasty)).toBe('a[2Jbcdef\ng');
  expect(clean({ 'k\u200b': [nasty, 1, null] })).toEqual({ k: ['a[2Jbcdef\ng', 1, null] });
  const printed = jsonForScreens({ nasty });
  expect(printed).not.toMatch(/(?!\n)[\p{Cc}\p{Cf}]/u);
  expect(JSON.parse(printed)).toEqual({ nasty });
});
