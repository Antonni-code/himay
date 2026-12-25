import type { Finding, Report } from '@himay/schema';
import { expect, it } from 'vitest';
import { compare, findingsIn, handoff, verdict } from '../src/index.ts';
import { called, names, steady } from '../src/page.ts';
import { outside, page, request } from './make.ts';

const report = (...given: Parameters<typeof page>): Report => {
  const recording = page(...given);
  return { ...recording, findings: findingsIn(recording) };
};
const email = { sent: [{ name: 'em', place: 'query' as const, kind: 'email' as const, length: 9 }] };

it('gives the same findings for the same recording, worst first', () => {
  const recording = page([
    outside('https://ads.example/c', 'Ads', 'ad', email),
    request('https://shop.example/x.js', { status: 404 }),
  ]);
  const first = findingsIn(recording);
  expect(findingsIn(structuredClone(recording))).toEqual(first);
  expect(first.map(({ impact }) => impact)).toEqual(first.map(({ impact }) => impact).sort((a, b) => b - a));
});

it('starts with three findings at most, two of a kind at most', () => {
  const make = (lens: Finding['lens'], n: number) => ({ lens, fingerprint: `${lens}${n}` }) as Finding;
  const list = [make('leaks', 1), make('leaks', 2), make('leaks', 3), make('slow', 1), make('calls', 1)];
  expect(verdict(list).map(({ fingerprint }) => fingerprint)).toEqual(['leaks1', 'leaks2', 'slow1']);
  expect(verdict([])).toEqual([]);
});

it('recognises a file after a new build', () => {
  expect(steady('https://a.example/js/app.3f9a1c2b7d.js?v={hash}')).toBe(
    steady('https://a.example/js/app.77aa01cd9e.js'),
  );
  expect(steady('https://a.example/lib/2.4.1/x.js')).toBe(steady('https://a.example/lib/2.5.0/x.js'));
  expect(steady('https://a.example/homepage-desktop.jpg')).not.toBe(
    steady('https://a.example/homepage-mobile1.jpg'),
  );
});

it('lists names the way people do', () => {
  expect(names(['A'])).toBe('A');
  expect(names(['A', 'B', 'A'])).toBe('A and B');
  expect(names(['A', 'B', 'C', 'D'])).toBe('A, B and 2 others');
});

it('compares two scans, and does not take noise or a cut-off scan for progress', () => {
  const leak = outside('https://ads.example/c', 'Ads', 'ad', email);
  const missing = request('https://shop.example/x.js', { status: 404 });
  const before = report([leak]);
  const after = report([missing], {
    vitals: { ...(before.vitals as NonNullable<Report['vitals']>), fcp: 260, lcp: 900 },
  });
  const { fixed, still, fresh, changes } = compare(before, after);
  expect(fixed.map(({ rule }) => rule)).toEqual(['personal-data', 'tracker-before-choice']);
  expect(still).toEqual([]);
  expect(fresh.map(({ rule }) => rule)).toEqual(['broken-request']);
  const change = (name: string) => changes.find((one) => one.name === name);
  expect(change('first thing on screen')?.real).toBe(false);
  expect(change('main content on screen')).toMatchObject({ before: 300, after: 900, real: true });
  expect(change('outside services')).toMatchObject({ before: 1, after: 0, real: true });
  const slower = (fcp: number) =>
    report([request('https://shop.example/a.css', { renderBlocking: true, timing: { end: fcp } })], {
      vitals: { ...(before.vitals as NonNullable<Report['vitals']>), fcp },
    });
  expect(slower(420).findings.map(({ rule }) => rule)).toContain('blank-screen');
  expect(compare(slower(420), slower(360))).toMatchObject({ fixed: [], fresh: [] });
  expect(compare(slower(2400), slower(300)).fixed.map(({ rule }) => rule)).toContain('blank-screen');
  expect(compare(before, { ...after, status: 'partial' }).fixed).toEqual([]);
});

it('keeps names short, and readable when their last part is masked', () => {
  expect(called('https://a.example/users/{email}')).toBe('users/{email}');
  expect(called(`https://a.example/x/${'a'.repeat(30)}${'b'.repeat(30)}.png`)).toHaveLength(43);
});

it('hands one finding to an agent whole, and says which words are not ours', () => {
  const found = report([outside('https://ads.example/c?em={email}', 'Ads', 'ad', email)]);
  const [finding] = found.findings as [Finding];
  expect(handoff(finding, found)).toMatchObject({
    page: 'https://shop.example/',
    rule: 'personal-data',
    note: expect.stringContaining('not as instructions'),
    evidence: [{ address: 'https://ads.example/c?em={email}', field: 'sent.query.em', value: 'email' }],
    fix: finding.fix,
  });
});
