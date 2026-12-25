import type { Request } from '@himay/schema';
import { expect, it } from 'vitest';
import { kept, span, story } from '../app/plain.ts';

const keep = (rule?: string) => kept({ headers: rule ? { 'cache-control': rule } : {} });

it('says how long a file is kept without the word cache', () => {
  expect(keep('public, max-age=31536000, immutable')).toBe(
    'Browsers may keep it for a year, so a second visit is quicker.',
  );
  expect(keep('max-age=3600')).toContain('for an hour');
  expect(keep('no-store, max-age=99')).toContain('every visit downloads it again');
  expect(keep('max-age=0, must-revalidate')).toContain('ask on every visit');
  expect(keep('s-maxage=600')).toContain('does not say');
  expect(keep()).toContain('does not say');
  expect([span(172_800), span(5_184_000), span(90), span(1), span(31_535_000)]).toEqual([
    '2 days',
    '2 months',
    '2 minutes',
    'a second',
    'a year',
  ]);
});

const request = (more: object) =>
  ({
    status: 200,
    failure: null,
    bytes: 1000,
    decodedBytes: 5000,
    method: 'GET',
    headers: {},
    renderBlocking: false,
    timing: { asked: 100, sent: 100, firstByte: 180, end: 300 },
    ...more,
  }) as unknown as Request;
const item = { id: 'r1', start: 100, end: 300, type: 'Script' } as Parameters<typeof story>[0];

it('tells one file as a story, and does not praise what never came', () => {
  const [first, weight] = story(item, request({}));
  expect(first).toBe(
    'The page asked for it after 0.10 s, waited 0.08 s for an answer, and had all of it at 0.30 s.',
  );
  expect(weight).toBe('It weighs 1 KB, packed. Opened it is 5 KB.');
  const gone = story(item, request({ status: 404 })).join(' ');
  expect(gone).toContain('nothing at this address');
  expect(gone).not.toMatch(/weighs|Browsers/);
  expect(story({ ...item, end: null }, undefined)).toEqual([
    'The page asked for it after 0.10 s. The answer is still on its way.',
  ]);
});
