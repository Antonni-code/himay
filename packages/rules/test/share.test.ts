import type { Report } from '@himay/schema';
import { expect, it } from 'vitest';
import { findingsIn, forSharing, type Recording } from '../src/index.ts';
import { IN_PUBLIC } from '../src/share.ts';
import { CASES } from './cases.ts';
import { outside, page, request } from './make.ts';

const report = (recording: Recording): Report => ({ ...recording, findings: findingsIn(recording) });

it('has public words for every rule, with nothing in them that leads anywhere', () => {
  expect(Object.keys(IN_PUBLIC).sort()).toEqual(Object.keys(CASES).sort());
  for (const [rule, [speaks]] of Object.entries(CASES)) {
    const whole = report(speaks);
    const { findings } = forSharing(
      { ...whole, findings: whole.findings.filter((f) => f.rule === rule) },
      true,
    );
    expect(findings.length, rule).toBeGreaterThan(0);
    for (const { text } of findings) {
      expect(text, rule).toMatch(/^[A-Z0-9][^/{}?=<>"_:]+\.$/);
      expect(text, rule).not.toMatch(/\.\w*[a-z]|undefined|NaN|example|Stripe|Tracker|\bAds\b/);
      expect(text.length, rule).toBeLessThan(90);
    }
  }
});

it('keeps the name of the site to itself until asked', () => {
  const recording = report(
    page([
      outside('https://ads.example/t.js', 'Google Analytics', 'analytics'),
      outside('https://cdn.example/t.js', 'Shop Holding Inc.', 'cdn'),
      request('https://shop-example.files.test/a.js', {
        owner: { name: 'shop-example.files.test', via: 'unknown' },
      }),
    ]),
  );
  const hidden = forSharing(recording, false);
  expect(hidden).toMatchObject({ site: null, services: 3, requests: 4 });
  expect([...hidden.owners.values()]).toEqual(['This site', 'Google Analytics', 'Service 1', 'Service 2']);
  const named = forSharing(recording, true);
  expect(named.site).toBe('shop.example');
  expect([...named.owners.values()]).toContain('shop-example.files.test');
});
