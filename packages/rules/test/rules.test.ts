import { Finding } from '@himay/schema';
import { describe, expect, it } from 'vitest';
import { findingsIn, RULES } from '../src/index.ts';
import { app, CASES, cookie, key, sent, shop } from './cases.ts';
import { outside, page, request } from './make.ts';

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
