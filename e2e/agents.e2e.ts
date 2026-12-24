import { execFile } from 'node:child_process';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { expect, test } from '@playwright/test';

/** Programs share one address here, and one address gets five scans a minute. This file starts four. */
const server = process.env.HIMAY_URL ?? 'http://localhost:3000';
const environment = async () => ({
  PATH: process.env.PATH ?? '',
  HIMAY_URL: server,
  XDG_CONFIG_HOME: await mkdtemp(join(tmpdir(), 'himay-')),
});

type Entry = { rule: string; fingerprint: string; fix: { target: string } };

test('an agent scans, reads the fix, repairs, and proves it', async () => {
  const env = await environment();
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: ['apps/mcp/src/main.ts'],
    env,
  });
  const client = new Client({ name: 'e2e', version: '1' });
  await client.connect(transport);
  const call = async <T>(name: string, args: Record<string, unknown>) => {
    const { isError, structuredContent, content } = await client.callTool({ name, arguments: args });
    expect(isError, JSON.stringify(content)).toBeFalsy();
    return structuredContent as T;
  };
  // This page is broken on the first visit and repaired from the second on.
  const url = `http://shop.himay.test/repair/${Date.now() % 1e6}`;
  type Scan = { scan_id: string; verdict: Entry[]; total: number };
  const before = await call<Scan>('scan_url', { url });
  const key = before.verdict.find(({ rule }) => rule === 'exposed-key') as Entry;
  expect(key.fix.target).toContain('app.js');
  const leaks = await call<{ findings: Entry[] }>('get_findings', { scan_id: before.scan_id, lens: 'leaks' });
  expect(leaks.findings.map(({ fingerprint }) => fingerprint)).toContain(key.fingerprint);

  const after = await call<Scan>('scan_url', { url });
  const result = await call<{ fixed: Entry[]; new: Entry[] }>('compare_scans', {
    before: before.scan_id,
    after: after.scan_id,
  });
  expect(result.fixed.map(({ fingerprint }) => fingerprint)).toContain(key.fingerprint);
  expect(result.new).toEqual([]);
  await client.close();
});

test('a build fails on a leak and passes when there is none', async () => {
  const env = await environment();
  const himay = (...args: string[]) =>
    new Promise<{ code: number; out: string }>((done) => {
      execFile(process.execPath, ['apps/cli/src/main.ts', ...args], { env, maxBuffer: 1e8 }, (error, out) =>
        done({ code: Number(error?.code ?? 0), out }),
      );
    });
  const shop = await himay('scan', 'http://shop.himay.test/', '--fail-on', 'leaks');
  expect(shop.code).toBe(1);
  expect(shop.out).toContain('1. Anyone can read a secret in app.js: Stripe secret key.');
  expect(shop.out).not.toContain('sk_live');
  const refused = await himay('scan', 'http://127.0.0.1/', '--fail-on', 'leaks');
  expect(refused.code).toBe(2);
  const whole = await himay('scan', 'http://shop.himay.test/', '--json');
  const file = join(env.XDG_CONFIG_HOME, 'report.json');
  await writeFile(file, whole.out);
  expect((await himay('compare', file, file, '--fail-on', 'any')).code).toBe(0);
});
