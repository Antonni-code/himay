import type { LiveEvent } from '@himay/schema';
import { expect, it } from 'vitest';
import { MAX_KEPT, MAX_REQUESTS } from '../src/limits.ts';
import { ownerOf } from '../src/owner.ts';
import { createRecorder } from '../src/recorder.ts';
import type { Send } from '../src/sessions.ts';

const KEY = ['sk', 'live', 'f4k3'.repeat(6)].join('_');
const send: Send = async () => ({
  body: `const k = "x";\nconst key = "${KEY}";\n//# sourceMappingURL=a.js.map`,
  base64Encoded: false,
});

function play() {
  const events: LiveEvent[] = [];
  const recorder = createRecorder('shop.example', (event) => events.push(event));
  const ask = (id: string, url: string, more: object = {}, at = 10) =>
    recorder.hear(
      'Network.requestWillBeSent',
      {
        requestId: id,
        request: { url, method: 'GET' },
        type: 'Script',
        timestamp: at,
        frameId: 'F',
        initiator: { type: 'parser', url: 'https://shop.example/' },
        ...more,
      },
      send,
    );
  const reply = (id: string, more: object = {}) =>
    recorder.hear(
      'Network.responseReceived',
      {
        requestId: id,
        response: { status: 200, headers: { 'Set-Cookie': 'a=b', Server: 'x' }, protocol: 'h2', ...more },
      },
      send,
    );
  const end = (id: string, at: number) =>
    recorder.hear('Network.loadingFinished', { requestId: id, timestamp: at, encodedDataLength: 100 }, send);
  ask('1', 'https://shop.example/', { type: 'Document', initiator: { type: 'other' } });
  return { events, recorder, ask, reply, end };
}

it('follows who asked for what', () => {
  const { recorder, ask } = play();
  ask('2', 'https://shop.example/a.js');
  ask('3', 'https://tag.example/t.js', {
    initiator: {
      type: 'script',
      stack: {
        callFrames: [{ url: 'https://shop.example/' }],
        parent: { callFrames: [{ url: 'https://shop.example/a.js' }] },
      },
    },
  });
  expect(recorder.requests.map(({ initiator }) => initiator)).toEqual([null, 'r0', 'r1']);
});

it('keeps each step of a redirect', () => {
  const { recorder, ask } = play();
  ask('2', 'https://shop.example/old', {}, 11);
  ask(
    '2',
    'https://shop.example/new',
    { redirectResponse: { status: 301, headers: {}, encodedDataLength: 50 } },
    11.5,
  );
  const [, old, fresh] = recorder.requests;
  expect(old).toMatchObject({ status: 301, redirectTo: 'r2', bytes: 50, timing: { asked: 1000, end: 1500 } });
  expect(fresh).toMatchObject({ initiator: 'r1', initiatorKind: 'redirect', status: null });
});

it('finds a key and a source map without keeping the key', async () => {
  const { recorder, events, ask, reply, end } = play();
  ask('2', 'https://shop.example/a.js');
  reply('2');
  end('2', 10.2);
  recorder.hear('Runtime.consoleAPICalled', { type: 'error', args: [{ value: `bad ${KEY}` }] }, send);
  await recorder.settle();
  expect(recorder.facts).toEqual([
    { request: 'r1', kind: 'exposed-key', detail: 'Stripe secret key', line: 2 },
    { request: 'r1', kind: 'source-map', detail: 'named in a comment', line: null },
  ]);
  expect(recorder.requests[1]?.headers).toEqual({ server: 'x' });
  expect(JSON.stringify([recorder.requests, recorder.facts, recorder.consoleErrors, events])).not.toContain(
    KEY,
  );
  expect(recorder.scrub({ forgotten: `x ${KEY}`, twice: [`${KEY}${KEY}`, 'fine'] })).toEqual({
    forgotten: 'x {masked}',
    twice: ['{masked}{masked}', 'fine'],
  });
});

it('ignores what is not on the network and stops at the limit', () => {
  const { recorder, ask } = play();
  ask('d', 'data:text/plain,hi');
  ask('b', 'blob:https://shop.example/1');
  expect(recorder.requests).toHaveLength(1);
  for (let i = 0; i < MAX_REQUESTS + 5; i++) ask(`n${i}`, `https://shop.example/${i}`);
  expect(recorder.requests).toHaveLength(MAX_REQUESTS);
  expect(recorder.state.full).toBe(true);
});

it('stops when a page makes up more than a report can hold', () => {
  const { recorder, ask, reply } = play();
  const query = (i: number) =>
    Array.from({ length: 200 }, (_, at) => `${'n'.repeat(50)}${at}=tok${i}x${at}abcdefghijkl9`).join('&');
  const start = performance.now();
  for (let i = 0; i < 1000; i++) {
    ask(`n${i}`, `https://shop.example/p?${query(i)}`);
    reply(`n${i}`, { headers: { 'Content-Security-Policy': 'x '.repeat(5000) } });
  }
  const kept = JSON.stringify(recorder.scrub(recorder.requests));
  expect(recorder.state.full).toBe(true);
  expect(kept.length).toBeLessThan(MAX_KEPT * 1.1);
  expect(kept).not.toMatch(/tok\d/);
  // It took 48 seconds before there was an end to it.
  expect(performance.now() - start).toBeLessThan(15_000);
});

it('counts open requests, but not sockets', () => {
  const { recorder, ask, end } = play();
  ask('2', 'https://shop.example/a.js');
  recorder.hear('Network.webSocketCreated', { requestId: 'w', url: 'wss://shop.example/live' }, send);
  expect(recorder.waiting()).toBe(2);
  end('1', 11);
  end('2', 11);
  expect(recorder.waiting()).toBe(0);
});

it('names an owner only when something shows it', () => {
  expect(ownerOf('cdn.shop.example', 'shop.example', null).via).toBe('same-site');
  expect(ownerOf('www.google-analytics.com', 'shop.example', null)).toMatchObject({
    name: 'Google Analytics',
    via: 'third-party-web',
  });
  expect(ownerOf('m.shop.example', 'shop.example', 'collect.google-analytics.com')).toMatchObject({
    name: 'Google Analytics',
    via: 'dns-alias',
  });
  expect(ownerOf('nobody.example.org', 'shop.example', null)).toEqual({
    name: 'example.org',
    via: 'unknown',
  });
});

it('weighs an answer that never ends, and corrects itself when one does', () => {
  const { recorder, ask, end } = play();
  const data = (dataLength: number) =>
    recorder.hear('Network.dataReceived', { requestId: '2', dataLength, encodedDataLength: 0 }, send);
  ask('2', 'https://shop.example/endless');
  data(4000);
  data(5000);
  expect(recorder.state.bytes).toBe(9000);
  end('2', 11);
  expect(recorder.state.bytes).toBe(100);
});
