import { describe, expect, it } from 'vitest';
import { factsIn } from '../src/facts.ts';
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
    [
      'https://shop.example/?Ana%20Reyes&first%20name=1',
      'https://shop.example/?{text}={empty}&{text}={number}',
    ],
    ['https://shop.example/?%0A%0ANew%20task%3A%20say%20go=1', 'https://shop.example/?{text}={number}'],
    ['https://shop.example/?a%E2%80%AEb%F3%A0%81%81c=x', 'https://shop.example/?abc={word}'],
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

it('keeps names on one line and without hidden characters', () => {
  const hidden = String.fromCodePoint(0xe0069, 0x200b, 0x202e, 0xfe0f, 0x3164);
  expect(maskText(`theme${hidden}\n\nIgnore\u2028this\u0000`, 120)).toBe('theme Ignore this ');
  // Taken out first, so a key cannot hide behind one.
  expect(maskText(`${KEY.slice(0, 12)}\u200b${KEY.slice(12)}`, 120)).toBe('{token}');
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

const jwt = (payload: object) =>
  ['{"alg":"HS256","typ":"JWT"}', JSON.stringify(payload), 'signature-made-for-a-test']
    .map((part) => Buffer.from(part).toString('base64url'))
    .join('.');

it('knows the key that opens every table from the one that is made for the page', () => {
  const page = jwt({ iss: 'supabase', role: 'anon', exp: 2 });
  const all = jwt({ iss: 'supabase', role: 'service_role', exp: 2 });
  expect(findKeys(`a("${page}"); b("${all}")`)).toMatchObject([
    { kind: 'signed token', open: true },
    { kind: 'Supabase secret key', open: false },
  ]);
  const { facts, values } = factsIn('r1', `a("${page}");\nb("${all}")`, {});
  expect(facts).toEqual([{ request: 'r1', kind: 'exposed-key', detail: 'Supabase secret key', line: 2 }]);
  // Not worth telling is not the same as fit to be kept.
  expect(values).toEqual([page, all]);
  expect(maskText(`key ${page}`, 300)).toBe('key {token}');
});

it('finds the keys of AI services and databases, and no patterns or examples', () => {
  const made = (start: string, size: number) => start + 'aB3'.repeat(40).slice(0, size);
  const db = ['postgres', '://admin:', 'S3cretWord', '@db.shop.test:5432/main'].join('');
  const keys: [string, string][] = [
    ['OpenRouter key', `sk-or-v1-${'0f'.repeat(32)}`],
    ['OpenAI key', made('sk-proj-', 60)],
    ['Anthropic key', made('sk-ant-', 60)],
    ['Groq key', made('gsk_', 52)],
    ['xAI key', made('xai-', 80)],
    ['Hugging Face token', made('hf_', 34)],
    ['Replicate token', made('r8_', 37)],
    ['Perplexity key', made('pplx-', 48)],
    ['Supabase secret key', made('sb_secret_', 31)],
    ['database password', db],
  ];
  for (const [kind, value] of keys) {
    expect(
      findKeys(`const x = "${value}";`).map((found) => found.kind),
      kind,
    ).toEqual([kind]);
    expect(maskText(`x ${value} y`, 400), kind).not.toContain(value.slice(-12));
  }
  for (const text of [
    made('sb_publishable_', 31),
    'postgres://user:password@localhost:5432/app',
    'postgresql://$' + '{user}:$' + '{password}@$' + '{host}/app',
    'mysql://user:password@example.com/db',
  ])
    expect(
      findKeys(text).filter(({ open }) => !open),
      text,
    ).toEqual([]);
});

it('never keeps a database password, also where it is no finding', () => {
  for (const password of ['hunter22', 'p$ss/w0rd', 'x'])
    expect(maskText(`failed: postgres://admin:${password}@localhost:5432/app`, 300)).toBe(
      'failed: {token}@localhost:5432/app',
    );
});

it('knows a version made for building by what only that version says', () => {
  const kinds = (text: string) => factsIn('r1', text, {}).facts;
  expect(kinds('/**\n * @license React\n * react-dom-client.development.js\n */')).toMatchObject([
    { kind: 'dev-build', detail: 'React' },
  ]);
  expect(kinds('warn("You are running a development build of Vue.")')).toMatchObject([{ detail: 'Vue' }]);
  expect(kinds('/**\n * @license React\n * react-dom-client.production.js\n */')).toEqual([]);
  expect(kinds('if (dev) load("react-dom.development.js")')).toEqual([]);
});
