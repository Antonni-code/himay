import { readFileSync } from 'node:fs';
import { findingsIn } from '@himay/rules';
import { Report } from '@himay/schema';
import { expect, it } from 'vitest';
import { ago, EXAMPLE, reportAt } from '../app/shelf.ts';

const text = readFileSync(new URL('../public/example.json', import.meta.url), 'utf8');

it('the example is a real recording, and says what the rules say today', () => {
  const { findings, ...recording } = Report.parse(JSON.parse(text));
  expect(recording).toMatchObject({ id: EXAMPLE, status: 'complete' });
  // When this fails, a rule or its words changed: run `pnpm stack`, then `pnpm example`.
  expect(findingsIn(recording)).toEqual(findings);
  expect(findings[0]?.rule).toBe('exposed-key');
});

it('the example names nobody and keeps no secret', () => {
  const hosts = new Set((JSON.parse(text) as Report).requests.map(({ host }) => host));
  for (const host of hosts) expect(host).toMatch(/\.example$/);
  expect(text).not.toMatch(/sk_live|ana\.demo/);
});

it('knows where a report is, and how long ago it was made', () => {
  expect(reportAt(EXAMPLE)).toBe('/example.json');
  expect(reportAt('a/b')).toBe('/api/scans/a%2Fb');
  const now = Date.parse('2026-12-25T12:00:00Z');
  expect(ago(now - 20_000, now)).toBe('just now');
  expect(ago(now - 3 * 60_000, now)).toBe('3 minutes ago');
  expect(ago(now - 26 * 3_600_000, now)).toBe('yesterday');
});
