import type { IncomingMessage } from 'node:http';
import { expect, it } from 'vitest';
import { callerAddress, readerOf } from '../api/who.ts';

const from = (remoteAddress: string, headers: Record<string, string> = {}) =>
  ({ socket: { remoteAddress }, headers }) as unknown as IncomingMessage;

it('believes a forwarded address only behind our own proxy, and only the last one', () => {
  const request = from('::ffff:192.0.2.7', { 'x-forwarded-for': '1.1.1.1, 192.0.2.99' });
  expect(callerAddress(request, false)).toBe('192.0.2.7');
  expect(callerAddress(request, true)).toBe('192.0.2.99');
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
