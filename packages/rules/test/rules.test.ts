import type { Cookie } from '@himay/schema';
import { Finding } from '@himay/schema';
import { describe, expect, it } from 'vitest';
import { findingsIn, type Recording, RULES } from '../src/index.ts';
import { outside, page, picture, request } from './make.ts';

const shop = 'https://shop.example';
const vitals = (more: object): Partial<Recording> => ({
  vitals: { ...(page().vitals as NonNullable<Recording['vitals']>), ...more },
});
const cookie = (more: Partial<Cookie>): Cookie => ({
  name: 'session_id',
  domain: 'shop.example',
  length: 30,
  session: true,
  days: null,
  secure: true,
  httpOnly: true,
  sameSite: 'Lax',
  thirdParty: false,
  ...more,
});
const sent = (kind: 'email' | 'phone' | 'token' | 'id', place: 'query' | 'body' = 'query', name = 'uid') => ({
  sent: [{ name, place, kind, length: 20 }],
});

const css = request(`${shop}/a.css`, { type: 'Stylesheet', renderBlocking: true, timing: { end: 900 } });
const quick = request(`${shop}/a.css`, { type: 'Stylesheet', renderBlocking: true, timing: { end: 250 } });
const hero = request(`${shop}/hero.png`, { type: 'Image', bytes: 900_000, timing: { asked: 900 } });
const small = request(`${shop}/hero.avif`, { type: 'Image', bytes: 60_000 });
const app = request(`${shop}/app.js`);
const twin = [1, 2].map((n) => request(`${shop}/i${n}.png`, { type: 'Image', decodedBytes: 5000 }));
const heavy = (name: string, category?: string) =>
  outside(`https://${name}.example/x.js`, name, category, { bytes: 500_000 });
const alias = (host: string) =>
  request(`https://${host}/b`, { owner: { name: 'Tracker', via: 'dns-alias', alias: 'x.tracker.example' } });
const key = (detail: string) => ({
  facts: [{ request: app.id, kind: 'exposed-key' as const, detail, line: 3 }],
});
const plain = (bytes: number, headers = {}) =>
  request(`${shop}/big.js`, {
    bytes,
    decodedBytes: bytes,
    headers: { 'cache-control': 'max-age=99999999', ...headers },
  });
const loose = (bytes: number, value: string) =>
  request(`${shop}/big.js`, { bytes, headers: { 'content-encoding': 'br', 'cache-control': value } });

/** For each rule, a recording it must speak up about and one it must stay silent on. */
const CASES: Record<string, [speaks: Recording, silent: Recording]> = {
  'blank-screen': [page([css], vitals({ fcp: 950 })), page([quick], vitals({ fcp: 300 }))],
  'late-main-picture': [
    page([hero], { ...vitals({ lcp: 2500, lcpRequest: hero.id }), pictures: [picture(hero)] }),
    page([small], { ...vitals({ lcp: 900, lcpRequest: small.id }), pictures: [picture(small)] }),
  ],
  'heavy-picture': [
    page([hero], { pictures: [picture(hero)] }),
    page([small], { pictures: [picture(small, { natural: [2400, 1200] })] }),
  ],
  'frozen-page': [page([app], vitals({ tbt: 800 })), page([app], vitals({ tbt: 200 }))],
  'not-compressed': [page([plain(200_000)]), page([plain(200_000, { 'content-encoding': 'gzip' })])],
  'not-kept': [page([loose(200_000, 'max-age=60')]), page([loose(200_000, 'public, max-age=604800')])],
  'outside-weight': [page([heavy('chat')]), page([heavy('files', 'cdn')])],
  'repeated-request': [
    page([1, 2].map(() => request(`${shop}/api/cart`, { type: 'Fetch' }))),
    page([1, 2].map(() => request(`${shop}/pixel`, { type: 'Ping' }))),
  ],
  'duplicate-file': [page(twin), page(twin.map((one, n) => ({ ...one, decodedBytes: 5000 + n })))],
  'broken-request': [
    page([request(`${shop}/x.js`, { status: 404 })]),
    page([request(`${shop}/x`, { status: 204 })]),
  ],
  'exposed-key': [page([app], key('Stripe secret key')), page([app])],
  'personal-data': [
    page([outside('https://ads.example/c', 'Ads', undefined, sent('email'))]),
    page([request(`${shop}/newsletter`, sent('email'))]),
  ],
  'token-in-address': [
    page([outside('https://chat.example/c', 'Chat', undefined, sent('token'))]),
    page([outside('https://chat.example/c', 'Chat', undefined, sent('token', 'body'))]),
  ],
  'tracker-before-choice': [
    page([outside('https://ads.example/t.js', 'Ads', 'ad')]),
    page([outside('https://fonts.example/f.js', 'Fonts', 'cdn')]),
  ],
  'hidden-service': [page([alias('m.shop.example')]), page([alias('cdn.other.example')])],
  'source-map': [
    page([app], {
      facts: [{ request: app.id, kind: 'source-map', detail: 'named in a comment', line: null }],
    }),
    page([app]),
  ],
  'not-encrypted': [page([request('http://shop.example/x.js')]), page([app])],
  'weak-cookie': [
    page([], { cookies: [cookie({ httpOnly: false })] }),
    page([], { cookies: [cookie({}), cookie({ name: 'theme', httpOnly: false })] }),
  ],
  'missing-headers': [page([], {}, { headers: { 'content-encoding': 'br' } }), page()],
};

describe('every rule', () => {
  it('has a case here', () => {
    expect(Object.keys(CASES)).toHaveLength(RULES.length);
  });

  for (const [rule, [speaks, silent]] of Object.entries(CASES)) {
    it(`${rule} speaks when it should, and only then`, () => {
      const found = findingsIn(speaks).filter((finding) => finding.rule === rule);
      expect(found.length).toBeGreaterThan(0);
      expect(findingsIn(silent).filter((finding) => finding.rule === rule)).toEqual([]);
      const ids = new Set(speaks.requests.map(({ id }) => id));
      for (const finding of found) {
        Finding.parse(finding);
        expect(finding.requests.every((id) => ids.has(id))).toBe(true);
        expect(finding.evidence.every((piece) => ids.has(piece.request))).toBe(true);
        expect(`${finding.title} ${finding.detail} ${finding.fix.summary} ${finding.verify}`).not.toMatch(
          /undefined|NaN|null| {2}/,
        );
        expect(finding.title).toMatch(/\.$/);
      }
    });
  }
});

it('says nothing about a page without problems, or one that never opened', () => {
  expect(findingsIn(page())).toEqual([]);
  expect(findingsIn({ ...page([app], key('Stripe secret key')), status: 'failed' })).toEqual([]);
});

it('calls a key that is often public only possible', () => {
  const [finding] = findingsIn(page([app], key('Google API key')));
  expect(finding).toMatchObject({ rule: 'exposed-key', certainty: 'possible' });
});

it('keeps quiet about what a busy page does anyway', () => {
  const rules = (...given: Parameters<typeof page>) => findingsIn(page(...given)).map(({ rule }) => rule);
  const twice = (url: string, method = 'GET') => [1, 2].map(() => request(url, { type: 'Fetch', method }));
  expect(rules(twice(`${shop}/batch`, 'POST'))).toEqual([]);
  expect(rules(twice(`${shop}/js?id={token}`))).toEqual([]);
  expect(rules([outside('https://chat.example/c', 'Chat', undefined, sent('token', 'query', 'v'))])).toEqual(
    [],
  );
  expect(rules([], { cookies: [cookie({ name: '{token}', httpOnly: false })] })).toEqual([]);
});
