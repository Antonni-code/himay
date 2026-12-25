import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { type Client, createClient } from '@himay/client';
import { findingsIn } from '@himay/rules';
import type { Report } from '@himay/schema';
import { expect, test } from 'vitest';
import { page, request } from '../../../packages/rules/test/make.ts';
import { run } from '../src/run.ts';

const clear: Report = { ...page(), findings: [] };
const brokenPage = page([request('https://shop.example/gone.js', { status: 404 })]);
const broken: Report = { ...brokenPage, findings: findingsIn(brokenPage) };

const go = async (args: string[], report: Report = clear) => {
  const said: string[] = [];
  const noted: string[] = [];
  const client: Client = {
    ...createClient({ server: 'http://himay.test', key: 'k'.repeat(22) }),
    start: async () => report.id,
    wait: async () => report,
    finished: async () => report,
  };
  const code = await run(args, { say: (text) => said.push(text), note: (text) => noted.push(text), client });
  return { code, said: said.join('\n'), noted: noted.join('\n') };
};
const saved = async (report: Report, name: string) => {
  const file = join(await mkdtemp(join(tmpdir(), 'himay-')), name);
  await writeFile(file, JSON.stringify(report));
  return file;
};

test('a clear page says so and exits with 0, even with --fail-on any', async () => {
  const { code, said } = await go(['scan', 'https://shop.example', '--fail-on', 'any']);
  expect(code).toBe(0);
  expect(said).toContain('No check found a problem.');
});

test('a finding is printed with its fix and place, and only fails a build when asked', async () => {
  expect(broken.findings.length).toBeGreaterThan(0);
  const { code, said } = await go(['scan', 'https://shop.example'], broken);
  expect(code).toBe(0);
  expect(said).toMatch(/1\. .+\n.+\n {3}Why: .+\n {3}Fix: .+\n {3}Where: .*gone\.js/);
  expect((await go(['scan', 'https://shop.example', '--fail-on', 'any'], broken)).code).toBe(1);
  expect((await go(['scan', 'https://shop.example', '--fail-on', 'leaks'], broken)).code).toBe(0);
});

test('--json prints the whole report and nothing else', async () => {
  const { said } = await go(['scan', 'https://shop.example', '--json'], broken);
  expect(JSON.parse(said)).toEqual(broken);
});

test('compare takes saved reports, and only new findings fail a build', async () => {
  const [before, after] = [await saved(broken, 'before.json'), await saved(clear, 'after.json')];
  const better = await go(['compare', before, after, '--fail-on', 'any']);
  expect(better.code).toBe(0);
  expect(better.said).toContain(`Fixed (${broken.findings.length})`);
  const worse = await go(['compare', after, before, '--fail-on', 'any']);
  expect(worse.code).toBe(1);
  expect(worse.said).toContain('New (');
});

test('what could not be done exits with 2 and explains itself', async () => {
  const failed: Report = { ...clear, status: 'failed', failure: 'no-answer' };
  expect(await go(['scan', 'https://shop.example'], failed)).toMatchObject({
    code: 2,
    said: 'The site did not answer.',
  });
  expect((await go(['compare', 'nowhere.json', 'nothing.json'])).noted).toContain(
    'no file or scan called nowhere.json',
  );
  expect((await go(['scan', 'https://a.example', '--fail-on', 'everything'])).code).toBe(2);
  expect((await go(['scan'])).noted).toContain('Usage');
  expect((await go(['--wrong'])).code).toBe(2);
});
