import type { FailureReason, Limit, LiveEvent, Report } from '@himay/schema';
import type { EgressResult, Gate } from './egress.ts';
import { MAX_KEPT, MAX_REQUESTS } from './limits.ts';
import { maskUrl } from './mask.ts';
import { measure, readCookies } from './measure.ts';
import { siteOf } from './owner.ts';
import { createRecorder, type Recorder } from './recorder.ts';
import { assemble } from './report.ts';
import { listenEverywhere, type Send } from './sessions.ts';
import { type Tab, VIEWPORT } from './tab.ts';

export const SOFT_MS = 25_000;
export const MAX_BYTES = 50_000_000;
const QUIET_MS = 2000;

export type ScanInput = {
  id: string;
  url: string;
  /** Gets a clean tab. The clock runs from here. */
  open: () => Promise<Tab>;
  emit: (event: LiveEvent) => void;
  /** The browser's way out, which also counts what comes through. */
  gate: Gate;
};

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** Opens one page, watches it until it rests or a limit is hit, and describes what happened. */
export async function scan({ id, url, open, emit, gate }: ScanInput): Promise<Report> {
  const scannedAt = new Date().toISOString();
  const start = performance.now();
  const recorder = createRecorder(new URL(url).hostname, (event) => emit(recorder.scrub(event)));
  const limits = new Set<Limit>();
  const tab = await open();
  try {
    const send = await listenEverywhere(tab.session, (...message) => {
      try {
        recorder.hear(...message);
      } catch (error) {
        // One message we did not expect must not end every scan this worker is running.
        console.error(`recorder: ${(error as Error).name} on ${message[0]}`);
      }
    });

    let failure: FailureReason | null = null;
    let navigation: string | null = null;
    void tab.open(url, SOFT_MS).catch((error: Error) => {
      navigation = /net::(ERR_\w+)/.exec(error.message)?.[1] ?? 'ERR_FAILED';
    });

    // Chromium reports sizes late for some responses, so the count at the door decides.
    const weigh = setInterval(async () => {
      if (await gate.overLimit()) limits.add('bytes');
    }, 1000);
    while (!tab.lost()) {
      await pause(100);
      const { state } = recorder;
      if (navigation && !state.main?.status) break;
      const now = performance.now();
      if (state.bytes > MAX_BYTES) limits.add('bytes');
      if (state.kept > MAX_KEPT) limits.add('report-size');
      else if (state.full || recorder.requests.length >= MAX_REQUESTS) limits.add('requests');
      if (now - start > SOFT_MS) limits.add('time');
      if (limits.size) break;
      const rested = state.loadedAt !== null && now - Math.max(state.loadedAt, state.lastNews) > QUIET_MS;
      if (rested && recorder.waiting() === 0) break;
    }
    clearInterval(weigh);
    const lost = tab.lost();
    if (lost) limits.add('browser-lost');
    const seen = lost
      ? { vitals: null, storage: [], pictures: [], cookies: [] }
      : await look(send, recorder, tab);
    const egress = await gate.close();
    if (egress?.overLimit) limits.add('bytes');
    failure = whyFailed(recorder, egress, navigation);
    return assemble({
      id,
      url: maskUrl(url),
      scannedAt,
      durationMs: Math.round(performance.now() - start),
      browser: `Chromium ${tab.version}`,
      viewport: [VIEWPORT.width, VIEWPORT.height],
      recorder,
      egress,
      limits: [...limits],
      failure,
      ...seen,
    });
  } finally {
    await tab.close();
  }
}

async function look(send: Send, recorder: Recorder, tab: Tab) {
  const [seen, cookies] = await Promise.all([
    measure(send, recorder),
    readCookies(tab, recorder.site()),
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
  // Cloudflare's browser turns a redirect to its own machine away before anything of ours sees it.
  if (main.failure?.includes('BLOCKED_BY_ADMINISTRATOR')) return 'refused-address';
  // The browser's own warning for plain http. What we refuse ourselves carries another name.
  if (main.failure === 'other') return 'http-only';
  if (main.status === null || (contact && !contact.answered)) return 'no-answer';
  if ([401, 403, 407, 429, 503].includes(main.status)) return 'blocked-by-site';
  if (main.status >= 400) return 'error-page';
  const type = main.headers['content-type'];
  if (type && !/html|xml/i.test(type)) return 'not-a-page';
  return null;
}

export const targetOf = (url: string): string => siteOf(new URL(url).hostname);
