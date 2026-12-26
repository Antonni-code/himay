import type { LiveEvent } from '@himay/schema';
import { afterEach, expect, it, vi } from 'vitest';
import { judge } from '../src/check.ts';
import { createLedger } from '../src/gate.ts';
import { DAY_S, isName, LEAST_S, LOOK_AT, mayOpen, SCAN_S, SHARE_S } from '../src/limits.ts';
import { lookUp } from '../src/names.ts';
import { isNew } from '../src/total.ts';
import { type Book, leave, takeTurn, today } from '../src/turns.ts';

const NOW = Date.parse('2026-12-24T12:00:00Z');
const visit = (id: string, more = {}) => ({
  id,
  who: `visitor ${id}`,
  line: `line ${id}`,
  target: `${id}.test`,
  ...more,
});
const fresh = (): Book => today(undefined, NOW, 'salt');

/** Chromium's own matching: a star stands for anything, and a file that is not a whole page is asked about. */
const stops = (url: string) =>
  LOOK_AT.filter((look) => !('resourceType' in look)).some(({ urlPattern }) =>
    new RegExp(
      `^${urlPattern
        .split('*')
        .map((part) => part.replace(/[[\].?]/g, '\\$&'))
        .join('.*')}$`,
    ).test(url),
  );

afterEach(() => vi.unstubAllGlobals());

it('opens names and refuses every address in numbers and every private name', () => {
  for (const url of [
    'https://shop.example/',
    'http://3d.shop.example/x',
    'https://xn--bcher-kva.example/?u=http://10.0.0.1',
  ])
    expect(mayOpen(url), url).toBe(true);
  for (const url of [
    'http://10.0.0.1/',
    'http://2130706433/',
    'http://0x7f.1/',
    'http://[::1]/',
    'http://127.0.0.1./',
    'http://localhost:9222/json',
    'http://a.localhost/',
    'http://printer.local/',
    'http://metadata.google.internal/',
    'http://metadata.google.internal./',
    'http://x@127.0.0.1/',
    'https://x:y@localhost/',
  ]) {
    expect(mayOpen(url), url).toBe(false);
    expect(stops(new URL(url).href), `${url} is looked at`).toBe(true);
  }
  expect(stops('https://shop.example/late.js?v=1')).toBe(false);
  expect(isName('shop.example.')).toBe(true);
});

it('gives browsers out 21 seconds apart and sends people away when the wait gets long', () => {
  const book = fresh();
  const starts = ['a', 'b', 'c', 'd', 'e'].map((id) => takeTurn(book, visit(id), NOW));
  expect(starts.slice(0, 4)).toEqual([0, 21, 42, 63].map((s) => ({ starts: NOW + s * 1000 })));
  expect(starts[4]).toEqual({ refused: 'busy' });
});

it('gives a visitor one scan at a time, and a site one visit at a time', () => {
  const book = fresh();
  takeTurn(book, visit('a'), NOW);
  expect(takeTurn(book, visit('b', { who: 'visitor a' }), NOW)).toEqual({ refused: 'one-at-a-time' });
  expect(takeTurn(book, visit('c', { target: 'a.test' }), NOW)).toEqual({
    starts: NOW + SCAN_S * 1000 + 5000,
  });
  leave(book, 'a', 5);
  expect(takeTurn(book, visit('b', { who: 'visitor a' }), NOW)).toMatchObject({ starts: expect.any(Number) });
});

it('stops when the day is spent, counts lost scans in full and starts again at midnight', () => {
  const book = fresh();
  book.seconds = DAY_S - SCAN_S;
  expect(takeTurn(book, visit('a'), NOW)).toEqual({ starts: NOW });
  expect(takeTurn(book, visit('b'), NOW)).toEqual({ refused: 'spent' });
  const later = today(book, NOW + 600_000, 'other');
  expect(later).toMatchObject({ seconds: DAY_S, salt: 'salt', turns: [] });
  expect(today(later, NOW + 86_400_000, 'other')).toMatchObject({ seconds: 0, salt: 'other' });
});

it('leaves some of the day to everybody else, also when a visitor changes addresses or opens nothing', () => {
  const book = fresh();
  const line = 'one provider';
  let turns = 0;
  /** Each turn from a new address on the same line, long after the last. */
  const go = (seconds: number) => {
    const now = NOW + turns * 120_000;
    const turn = takeTurn(book, visit(`${turns}`, { line }), now);
    if ('refused' in turn) return turn.refused;
    leave(book, `${turns++}`, seconds);
    return null;
  };
  while (!go(30));
  expect(go(30)).toBe('your-share');
  expect(book.seconds).toBeLessThan(SHARE_S + SCAN_S);
  expect(takeTurn(book, visit('other'), NOW + 7_200_000)).toHaveProperty('starts');
  // A name that does not exist costs no browser. It still ends.
  turns = 0;
  Object.assign(book, fresh());
  while (!go(0));
  expect(turns).toBe(SHARE_S / LEAST_S);
  expect(book.seconds).toBe(0);
});

it('takes a book from before there were shares', () => {
  const { used: _, ...old } = fresh();
  const book = today(old as Book, NOW, 'salt');
  expect(takeTurn(book, visit('a'), NOW)).toEqual({ starts: NOW });
});

it('counts a browser once, and agents and the command line never as people', () => {
  const browser = new Headers({ 'sec-fetch-site': 'same-origin' });
  expect(isNew(browser, null)).toBe(true);
  expect(isNew(browser, 'the key to its reports')).toBe(false);
  expect(isNew(new Headers(), null)).toBe(false);
});

const answer = (...list: [number, string][]) =>
  vi.stubGlobal('fetch', async () => Response.json({ Answer: list.map(([type, data]) => ({ type, data })) }));

it('refuses a name when one of its addresses is private', async () => {
  answer([1, '93.184.215.14'], [1, '10.0.0.1']);
  expect(await lookUp('http://names', 'mixed.example')).toHaveProperty('refused');
  answer([28, '::ffff:127.0.0.1']);
  expect(await lookUp('http://names', 'six.example')).toHaveProperty('refused');
  answer([5, 'Collect.Tracker.example.'], [1, '93.184.215.14']);
  expect(await lookUp('http://names', 'cdn.example')).toMatchObject({ alias: 'collect.tracker.example' });
  answer();
  expect(await lookUp('http://names', 'nobody.example', true)).toEqual({ refused: 'not-found' });
});

it('writes down who was contacted, and marks private ones', async () => {
  const gate = createLedger(async (host) =>
    host === 'inside.example' ? { refused: 'private' } : { addresses: [], alias: null },
  );
  const ask = (id: string, host: string) =>
    gate.hear({ type: 'request', request: { id, host, url: `https://${host}/` } } as LiveEvent);
  const end = (id: string, status: number | null) =>
    gate.hear({ type: 'end', id, at: 1, bytes: 10, status, failed: status === null });
  ask('r0', 'shop.example');
  end('r0', 200);
  ask('r1', 'shop.example');
  end('r1', null);
  ask('r2', 'inside.example');
  ask('r3', '10.0.0.1');
  ask('r4', 'silent.example');
  end('r4', null);
  const { bytes, contacts } = (await gate.close()) ?? {};
  expect(bytes).toBe(30);
  expect(contacts?.map(({ host, refused, answered }) => [host, refused, answered])).toEqual([
    ['shop.example', null, true],
    ['inside.example', 'private', true],
    ['10.0.0.1', 'names-only', true],
    ['silent.example', null, false],
  ]);
});

it('lets a whole page open only when its name leads somewhere public', async () => {
  const asked: string[] = [];
  const gate = createLedger(async (host, both) => {
    asked.push(`${host} ${both}`);
    if (host === 'broken.example') throw new Error('no answer');
    return host === 'inside.example' ? { refused: 'private' } : { addresses: ['93.184.215.14'], alias: null };
  });
  expect(await gate.leadsOut('shop.example', true)).toBe(true);
  expect(await gate.leadsOut('shop.example', false)).toBe(true);
  expect(await gate.leadsOut('inside.example', false)).toBe(false);
  // Nobody can tell: the page itself stays shut, a frame in it does not.
  expect(await gate.leadsOut('broken.example', true)).toBe(false);
  expect(await gate.leadsOut('broken.example', false)).toBe(true);
  expect(asked).toEqual(['shop.example true', 'inside.example true', 'broken.example true']);
  for (let i = 0; i < 30; i++) await gate.leadsOut(`${i}.example`, false);
  expect(asked.length).toBeLessThan(22);
  expect(await gate.leadsOut('late.example', true)).toBe(false);
});

it('the self-check does not take every 403 for a refusal', () => {
  const signed = { 'CF-Mitigated': 'guardrails', 'cf-brapi-guardrails-reason': 'not-in-allowlist' };
  expect(judge(403, signed)).toEqual({ as: 'shut', what: 'refused by guardrails: not-in-allowlist' });
  expect(judge(403, {}).as).toBe('shut');
  expect(judge(403, { server: 'inside' }).as).toBe('open');
  expect(judge(200, signed).as).toBe('open');
});
