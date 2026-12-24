import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { Report } from '@himay/schema';

const run = promisify(execFile);
const FILES = (process.env.HIMAY_COMPOSE ?? 'compose.yml,compose.demo.yml,compose.attack.yml').split(',');
const BASE = process.env.HIMAY_URL ?? 'http://localhost:3000';

export async function compose(args: string[], env: Record<string, string> = {}): Promise<string> {
  const files = FILES.flatMap((file) => ['-f', file]);
  const { stdout, stderr } = await run('docker', ['compose', '--project-directory', '.', ...files, ...args], {
    env: { ...process.env, ...env },
    maxBuffer: 64_000_000,
  });
  return stdout + stderr;
}

let visitors = 0;

/** Every call is a different visitor, so the limit per visitor is tested where it is meant to be. */
export async function scan(url: string): Promise<{ report: Report; seconds: number; firstEvent: number }> {
  const ip = `198.51.100.${++visitors}`;
  const start = performance.now();
  const answer = await post(url, ip);
  if (answer.status !== 202) throw new Error(`${url} was refused: ${answer.status}`);
  const { id, reader } = await answer.json();
  const headers = { authorization: `Bearer ${reader}` };
  let firstEvent = Number.NaN;
  let text = '';
  const events = await fetch(`${BASE}/api/scans/${id}/events`, {
    headers,
    signal: AbortSignal.timeout(55_000),
  });
  for await (const chunk of events.body as unknown as AsyncIterable<Uint8Array>) {
    text += Buffer.from(chunk).toString();
    if (Number.isNaN(firstEvent) && text.includes('"type":"request"'))
      firstEvent = (performance.now() - start) / 1000;
  }
  const seconds = (performance.now() - start) / 1000;
  const report = Report.parse(
    await fetch(`${BASE}/api/scans/${id}`, { headers }).then((response) => response.json()),
  );
  return { report, seconds, firstEvent };
}

export const post = (url: string, ip: string): Promise<Response> =>
  fetch(`${BASE}/api/scans`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
    body: JSON.stringify({ url }),
  });
