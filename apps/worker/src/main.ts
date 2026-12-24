import type { FailureReason, Report } from '@himay/schema';
import { SCHEMA } from '@himay/schema';
import { addEvents, type Db, finishScan, openDb, QUEUE, type ScanJob, startScan, sweep } from '@himay/store';
import { type Gate, openGate } from './egress.ts';
import { createBatch } from './events.ts';
import { maskUrl } from './mask.ts';
import { takeBrowser } from './pool.ts';
import { MAX_BYTES, SOFT_MS, scan } from './scan.ts';

const HARD_MS = 30_000;

const failed = ({ id, url }: ScanJob, failure: FailureReason): Report => ({
  schema: SCHEMA,
  id,
  url: maskUrl(url),
  finalUrl: null,
  scannedAt: new Date().toISOString(),
  status: 'failed',
  limits: [],
  failure,
  conditions: {
    lab: true,
    browser: 'none',
    viewport: [0, 0],
    country: null,
    consent: 'none given',
    http3: false,
    serviceWorkers: 'blocked',
    durationMs: 0,
  },
  vitals: null,
  requests: [],
  facts: [],
  cookies: [],
  storage: [],
  consoleErrors: [],
  contacts: [],
  pictures: [],
  findings: [],
});

async function work(db: Db, job: ScanJob): Promise<void> {
  const events = createBatch((from, list) => addEvents(db, job.id, from, list));
  await startScan(db, job.id);
  events.add({ type: 'status', status: 'running' });
  let report: Report;
  try {
    const browser = await takeBrowser();
    let gate: Gate | undefined;
    let timer: NodeJS.Timeout | undefined;
    try {
      gate = await openGate(browser.address, MAX_BYTES, HARD_MS);
      const late = new Promise<never>((_, fail) => {
        timer = setTimeout(() => fail(new Error('hard stop')), HARD_MS);
      });
      const run = scan({ ...job, browser: `ws://${browser.address}:9222/`, emit: events.add, gate });
      run.catch(() => {});
      report = await Promise.race([run, late]);
    } finally {
      clearTimeout(timer);
      await gate?.close();
      browser.release();
    }
  } catch (error) {
    // Never the message as it came: Playwright quotes addresses in it.
    console.error(`scan ${job.id} failed: ${(error as Error).name} ${maskUrl(job.url)}`);
    if (process.env.HIMAY_DEBUG) console.error(error);
    report = failed(job, 'internal');
  }
  await finishScan(db, job.id, report);
  events.add({ type: 'status', status: report.status });
  await events.end();
  console.log(
    `scan ${job.id} ${report.status} ${report.requests.length} requests ${report.conditions.durationMs} ms`,
  );
}

const db = await openDb();
const slots = Number(process.env.SCANS_AT_ONCE ?? 2);
await db.boss.work<ScanJob>(
  QUEUE,
  { localConcurrency: slots, pollingIntervalSeconds: 0.5 },
  async ([job]) => {
    if (job) await work(db, job.data);
  },
);
setInterval(() => void sweep(db).catch((error) => console.error('sweep:', error.message)), 60_000);
console.log(`worker ready, ${slots} at a time, ${SOFT_MS / 1000} s each`);
for (const signal of ['SIGTERM', 'SIGINT'] as const)
  process.on(signal, () => void db.close().finally(() => process.exit(0)));
