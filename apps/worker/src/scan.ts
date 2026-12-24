import type { FailureReason, Limit, LiveEvent, Report } from '@himay/schema';
import { chromium } from 'playwright-core';
import type { EgressResult, Gate } from './egress.ts';
import { maskUrl } from './mask.ts';
import { measure, readCookies } from './measure.ts';
import { siteOf } from './owner.ts';
import { createRecorder, MAX_REQUESTS, type Recorder } from './recorder.ts';
import { assemble } from './report.ts';
import { listenEverywhere, type Send } from './sessions.ts';

export const SOFT_MS = 25_000;
export const MAX_BYTES = 50_000_000;
const QUIET_MS = 2000;
const VIEWPORT = { width: 1366, height: 850 };

export type ScanInput = {
  id: string;
  url: string;
  /** Where the waiting browser listens. */
  browser: string;
  emit: (event: LiveEvent) => void;
  /** The browser's way out, which also counts what comes through. */
  gate: Gate;
};

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** Opens one page, watches it until it rests or a limit is hit, and describes what happened. */
export async function scan({ id, url, browser: endpoint, emit, gate }: ScanInput): Promise<Report> {
  const scannedAt = new Date().toISOString();
  const start = performance.now();
  const recorder = createRecorder(new URL(url).hostname, (event) => emit(recorder.scrub(event)));
  const limits = new Set<Limit>();
  let lost = false;
  const browser = await chromium.connectOverCDP(endpoint, { timeout: 8000 });
  browser.once('disconnected', () => {
    lost = true;
  });
  const version = browser.version();
  try {
    const context = await browser.newContext({
      viewport: VIEWPORT,
      acceptDownloads: false,
      serviceWorkers: 'block',
      // An ordinary browser, plus our name, so a site's owner can see who came by.
      userAgent: `Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${version.split('.')[0]}.0.0.0 Safari/537.36 Himay/0.1`,
    });
    const page = await context.newPage();
    context.on('page', (popup) => void popup.close().catch(() => {}));
    // A page can eat its own memory limit without taking the whole browser with it.
    page.once('crash', () => {
      lost = true;
    });
    page.on('dialog', (dialog) => void dialog.dismiss().catch(() => {}));
    const send = await listenEverywhere(await context.newCDPSession(page), (...message) => {
      try {
        recorder.hear(...message);
      } catch (error) {
        // One message we did not expect must not end every scan this worker is running.
        console.error(`recorder: ${(error as Error).name} on ${message[0]}`);
      }
    });

    let failure: FailureReason | null = null;
    let navigation: string | null = null;
    void page.goto(url, { waitUntil: 'commit', timeout: SOFT_MS }).catch((error: Error) => {
      navigation = /net::(ERR_\w+)/.exec(error.message)?.[1] ?? 'ERR_FAILED';
    });

    // Chromium reports sizes late for some responses, so the count at the door decides.
    const weigh = setInterval(async () => {
      if (await gate.overLimit()) limits.add('bytes');
    }, 1000);
    while (!lost) {
      await pause(100);
      const { state } = recorder;
      if (navigation && !state.main?.status) break;
      const now = performance.now();
      if (state.full || recorder.requests.length >= MAX_REQUESTS) limits.add('requests');
      if (now - start > SOFT_MS) limits.add('time');
      if (limits.size) break;
      const rested = state.loadedAt !== null && now - Math.max(state.loadedAt, state.lastNews) > QUIET_MS;
      if (rested && recorder.waiting() === 0) break;
    }
    clearInterval(weigh);
    if (lost) limits.add('browser-lost');
    const seen = lost
      ? { vitals: null, storage: [], pictures: [], cookies: [] }
      : await look(send, recorder, context);
    const egress = await gate.close();
    if (egress?.overLimit) limits.add('bytes');
    failure = whyFailed(recorder, egress, navigation);
    return assemble({
      id,
      url: maskUrl(url),
      scannedAt,
      durationMs: Math.round(performance.now() - start),
      browser: `Chromium ${version}`,
      viewport: [VIEWPORT.width, VIEWPORT.height],
      recorder,
      egress,
      limits: [...limits],
      failure,
      ...seen,
    });
  } finally {
    await browser.close().catch(() => {});
  }
}

async function look(send: Send, recorder: Recorder, context: Parameters<typeof readCookies>[0]) {
  const [seen, cookies] = await Promise.all([
    measure(send, recorder),
    readCookies(context, recorder.site()),
    recorder.settle(),
  ]);
  return { ...seen, cookies };
}

/** Only when there is no page to describe. A page that was cut short is partial, not failed. */
function whyFailed(
  recorder: Recorder,
  egress: EgressResult | null,
  navigation: string | null,
): FailureReason | null {
  const { main } = recorder.state;
  if (!main) return navigation ? 'no-answer' : 'internal';
  const contact = egress?.contacts.find(({ host }) => host === main.host);
  if (contact?.refused) return contact.refused === 'not-found' ? 'not-found' : 'refused-address';
  if (/^ERR_(?:CERT|SSL)/.test(navigation ?? '') || /ERR_(?:CERT|SSL)/.test(main.failure ?? ''))
    return 'bad-certificate';
  if (main.status === null || (contact && !contact.answered)) return 'no-answer';
  if ([401, 403, 407, 429, 503].includes(main.status)) return 'blocked-by-site';
  if (main.status >= 400) return 'error-page';
  const type = main.headers['content-type'];
  if (type && !/html|xml/i.test(type)) return 'not-a-page';
  return null;
}

export const targetOf = (url: string): string => siteOf(new URL(url).hostname);
