import http from 'node:http';
import net, { type AddressInfo } from 'node:net';
import { parseDeny } from '@himay/address';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { Gates } from '../src/gates.ts';
import { createProxy } from '../src/proxy.ts';
import { createResolve, type Target } from '../src/resolve.ts';

const listen = (server: net.Server) =>
  new Promise<number>((done) =>
    server.listen(0, '127.0.0.1', () => done((server.address() as AddressInfo).port)),
  );

let answers: Record<string, Target[]> = {};
let lookups: string[] = [];
const real = createResolve(parseDeny([]), []);
const resolve = async (host: string): Promise<Target> => {
  lookups.push(host);
  return answers[host]?.shift() ?? real(host);
};

const gates = new Gates();
const proxy = createProxy(gates, resolve);
let port = 0;

beforeAll(async () => {
  port = await listen(proxy);
});
afterAll(() => proxy.close());
beforeEach(() => {
  gates.close('127.0.0.1');
  gates.open({ client: '127.0.0.1', maxBytes: 1000, ttlMs: 5000 });
  answers = {};
  lookups = [];
});

const viaGet = (url: string) =>
  new Promise<{ status: number; why: unknown }>((done, fail) => {
    http
      .get({ host: '127.0.0.1', port, path: url, headers: { host: new URL(url).host } }, (response) => {
        response.resume();
        done({ status: response.statusCode ?? 0, why: response.headers['x-himay-refused'] });
      })
      .on('error', fail);
  });

const viaConnect = (authority: string) =>
  new Promise<string>((done, fail) => {
    const socket = net.connect(port, '127.0.0.1', () =>
      socket.write(`CONNECT ${authority} HTTP/1.1\r\nHost: ${authority}\r\n\r\n`),
    );
    socket.once('data', (data) => {
      done(data.toString());
      socket.destroy();
    });
    socket.on('error', fail);
  });

it('refuses every spelling of a private address', async () => {
  for (const host of [
    '127.0.0.1',
    '2130706433',
    '0x7f.1',
    '0177.0.0.1',
    '127.1',
    '[::1]',
    '[::ffff:127.0.0.1]',
    '169.254.169.254',
  ]) {
    expect((await viaGet(`http://${host}/`)).status, host).toBe(403);
  }
});

it('refuses private CONNECT targets and other ports', async () => {
  expect(await viaConnect('127.0.0.1:443')).toMatch(/403.*[\s\S]*loopback/);
  expect(await viaConnect('0x7f000001:443')).toContain('403');
  expect(await viaConnect('localhost:443')).toContain('403');
  expect(await viaConnect('example.com:22')).toMatch(/403.*[\s\S]*port/);
  expect(lookups).not.toContain('example.com');
});

it('keeps the first answer, so a name that rebinds never gets a second look', async () => {
  answers['rebind.test'] = [
    { addresses: ['192.0.2.1'], alias: null },
    { addresses: ['127.0.0.1'], alias: null },
  ];
  const gate = gates.get('127.0.0.1');
  const first = await gate?.resolve('rebind.test', resolve);
  const second = await gate?.resolve('rebind.test', resolve);
  expect(second).toEqual(first);
  expect(lookups).toEqual(['rebind.test']);
});

it('gives nothing to a client with no open scan', async () => {
  gates.close('127.0.0.1');
  expect(await viaGet('http://example.com/')).toEqual({ status: 403, why: 'no-scan' });
  expect(await viaConnect('example.com:443')).toContain('no-scan');
});

it('notes what was refused, and why', async () => {
  await viaGet('http://10.0.0.8/');
  expect(gates.close('127.0.0.1')?.contacts.get('10.0.0.8:80')).toMatchObject({
    refused: 'private',
    bytes: 0,
  });
});

it('cuts the scan off at its byte limit', () => {
  const gate = gates.get('127.0.0.1');
  if (!gate) throw new Error('no gate');
  const entry = gate.contact('big.test', 443);
  expect(gate.count(entry, 900)).toBe(true);
  expect(gate.count(entry, 200)).toBe(false);
  expect(gates.get('127.0.0.1')).toBeNull();
});

it('is not a web server and does not upgrade', async () => {
  const status = await new Promise((done) =>
    http.get({ host: '127.0.0.1', port, path: '/x' }, (r) => done(r.statusCode)),
  );
  expect(status).toBe(400);
});
