import type { IncomingMessage } from 'node:http';
import { expect, it } from 'vitest';
import { callerAddress, isCalledRight, readerOf } from '../api/who.ts';

const from = (remoteAddress: string, headers: Record<string, string> = {}) =>
  ({ socket: { remoteAddress }, headers }) as unknown as IncomingMessage;

it('believes a forwarded address only behind our own proxy, and only the last one', () => {
  const request = from('::ffff:192.0.2.7', { 'x-forwarded-for': '1.1.1.1, 192.0.2.99' });
  expect(callerAddress(request, false)).toBe('192.0.2.7');
  expect(callerAddress(request, true)).toBe('192.0.2.99');
});

it('on your own computer answers only to names nobody can buy', () => {
  const called = (host: string, trust = false) => isCalledRight(from('x', { host }), trust);
  for (const host of [
    'localhost:3000',
    '127.0.0.1:3000',
    '[::1]:3000',
    '192.168.1.5',
    'web:3000',
    'box.local',
  ])
    expect(called(host), host).toBe(true);
  for (const host of ['evil.example', 'evil.example:3000', 'localhost.evil.example', '127.0.0.1.nip.io', ''])
    expect(called(host), host).toBe(false);
  expect(called('himay.example', true)).toBe(true);
});

it('counts a whole IPv6 home as one visitor', () => {
  expect(callerAddress(from('2001:db8:1:2:aaaa::1'), false)).toBe('2001:db8:1:2::/64');
  expect(callerAddress(from('2001:db8:1:2::ffff'), false)).toBe('2001:db8:1:2::/64');
  expect(callerAddress(from('2001:db8::1'), false)).toBe('2001:db8:0:0::/64');
});

it('reads the key from a cookie or a bearer token, and nothing malformed', () => {
  const key = 'A'.repeat(22);
  expect(readerOf(from('x', { cookie: `a=1; himay_reader=${key}` }))).toBe(key);
  expect(readerOf(from('x', { authorization: `Bearer ${key}` }))).toBe(key);
  expect(readerOf(from('x', { cookie: `himay_reader=${key}x`, authorization: 'Bearer short' }))).toBeNull();
});
