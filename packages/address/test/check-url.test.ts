import { expect, it } from 'vitest';
import { checkUrl } from '../src/index.ts';

it.each([
  ['shop.example', 'https://shop.example/'],
  ['shop.example:443/a?b=1#c', 'https://shop.example/a?b=1'],
  [' http://shop.example ', 'http://shop.example/'],
  ['https://8.8.8.8/', 'https://8.8.8.8/'],
])('accepts %s', (input, href) => {
  const result = checkUrl(input);
  expect('url' in result && result.url.href).toBe(href);
});

it.each([
  ['', 'not-an-address'],
  ['hello there', 'not-an-address'],
  ['intranet', 'not-an-address'],
  ['file:///etc/passwd', 'scheme'],
  ['javascript:alert(1)', 'scheme'],
  ['ftp://shop.example', 'scheme'],
  ['https://me:pw@shop.example', 'credentials'],
  ['shop.example:8080', 'port'],
  ['localhost:3000', 'private'],
  ['http://2130706433/', 'private'],
  ['http://0x7f.1/', 'private'],
  ['http://0177.0.0.1/', 'private'],
  ['http://[::ffff:10.0.0.1]/', 'private'],
  ['http://169.254.169.254/latest', 'private'],
  ['printer.local', 'private'],
])('refuses %s as %s', (input, problem) => {
  expect(checkUrl(input)).toEqual({ problem });
});
