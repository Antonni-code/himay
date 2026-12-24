import { describe, expect, it } from 'vitest';
import { describeSent, kindOf, maskText, maskUrl } from '../src/mask.ts';
import { findKeys } from '../src/secrets.ts';

// Built from parts so that no scanner, ours included, takes this file for a leak.
const KEY = ['sk', 'live', 'f4k3'.repeat(6)].join('_');
const JWT = ['eyJhbGciOiJub25lIn0', 'eyJzdWIiOiJkZW1vIn0', 'c2lnbmF0dXJl'].join('.');

describe('kindOf', () => {
  it.each([
    ['', 'empty'],
    ['42', 'number'],
    ['1735000000000', 'number'],
    ['blue', 'word'],
    ['a longer note', 'text'],
    ['ana%40shop.example', 'email'],
    ['ana%2540shop.example', 'email'],
    ['https%3A%2F%2Fx.example%2F%3Fe%3Dana@shop.example', 'email'],
    ['https://x.example/a', 'url'],
    ['+63 917 555 0100', 'phone'],
    ['555-010-0199', 'phone'],
    ['6f9619ff-8b86-d011-b42d-00c04fc964ff', 'id'],
    ['d41d8cd98f00b204e9800998ecf8427e', 'hash'],
    [KEY, 'token'],
    [JWT, 'token'],
    ['GA1.2.1234567.1735000000', 'token'],
    ['{"a":1}', 'json'],
  ])('%s is %s', (value, kind) => expect(kindOf(value)).toBe(kind));
});

describe('maskUrl', () => {
  it.each([
    [
      'https://me:pw@shop.example/a?id=5&e=ana@shop.example#frag',
      'https://shop.example/a?id={number}&e={email}',
    ],
    [
      'https://shop.example/files/main.8f3a2c9d7b6e5f4a3b2c1d0e.js?v=3',
      'https://shop.example/files/main.8f3a2c9d7b6e5f4a3b2c1d0e.js?v={number}',
    ],
    [`https://shop.example/reset/${'aB3'.repeat(10)}`, 'https://shop.example/reset/{token}'],
    ['https://shop.example/u/ana%40shop.example/x.png', 'https://shop.example/u/{email}/x.png'],
    [`https://shop.example/${KEY}.js`, 'https://shop.example/{token}'],
    [`https://shop.example/?${JWT}`, 'https://shop.example/?{token}={empty}'],
    ['https://shop.example/?ana@shop.example=1', 'https://shop.example/?{email}={number}'],
    [
      'https://cdn.example/npm/swiper@11.0.5/logo@2x.png',
      'https://cdn.example/npm/swiper@11.0.5/logo@2x.png',
    ],
    ['data:text/plain,secret', 'data:…'],
    ['nonsense', '{address}'],
  ])('%s', (raw, masked) => expect(maskUrl(raw)).toBe(masked));
});

it('masks console lines', () => {
  const line = `Failed for ana@shop.example with ${KEY} at https://shop.example/a?t=${JWT} call 0917 555 0100`;
  const masked = maskText(line, 300);
  for (const secret of ['ana@', KEY, JWT, '555']) expect(masked).not.toContain(secret);
  expect(masked).toContain('https://shop.example/a?t={token}');
});

it('describes what was sent without the values', () => {
  const sent = describeSent(
    'https://t.example/c?em=ana@shop.example&v=1',
    JSON.stringify({ user: { phone: '+63 917 555 0100' }, ok: true }),
  );
  expect(sent.map(({ name, place, kind }) => `${place}:${name}:${kind}`)).toEqual([
    'query:em:email',
    'query:v:number',
    'body:phone:phone',
    'body:ok:word',
  ]);
  expect(JSON.stringify(sent)).not.toMatch(/ana|917/);
  expect(describeSent('https://t.example/', 'a=1&mail=x%40y.example')[1]).toMatchObject({
    name: 'mail',
    kind: 'email',
    length: 11,
  });
});

it('finds keys once each and ignores publishable ones', () => {
  expect(findKeys(`a "${KEY}" b ${JWT}`).map((key) => key.kind)).toEqual([
    'Stripe secret key',
    'signed token',
  ]);
  expect(findKeys(`pk_live_${'a1'.repeat(12)} sk-button-primary main.min.js`)).toEqual([]);
});

it('takes a private key whole, and leaves code that only reads keys alone', () => {
  const [begin, end] = ['BEGIN', 'END'].map((word) => `-----${word} RSA PRIVATE KEY-----`);
  const body = 'MIIEfake'.repeat(20);
  expect(findKeys(`const start = "${begin}"; const stop = "${end}";`)).toEqual([]);
  for (const line of ['\n', '\\n']) {
    expect(findKeys(`${begin}${line}${body}${line}${end}`)).toMatchObject([{ kind: 'private key' }]);
    expect(maskText(`${begin}${line}${body}${line}${end}`, 5000)).not.toContain('MIIEfake');
  }
});

it('stays fast on hostile text', () => {
  const start = performance.now();
  for (const text of [
    'a.'.repeat(200_000),
    'eyJ'.repeat(100_000),
    `${'a@'.repeat(100_000)}`,
    '-----BEGIN '.repeat(50_000),
  ]) {
    findKeys(text);
    maskText(text, 300);
    kindOf(text);
    maskUrl(
      `https://shop.example/${text.slice(0, 20_000)}?${text.slice(0, 20_000)}=${text.slice(0, 20_000)}`,
    );
  }
  expect(performance.now() - start).toBeLessThan(1500);
});
