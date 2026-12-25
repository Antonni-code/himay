import { Report } from '@himay/schema';
import { FAILURES, PROBLEMS } from '@himay/schema/states';

export { clean, jsonForScreens, plain } from './plain.ts';

/** Something went wrong that a person can read about. `code` is for programs. */
export class HimayError extends Error {
  readonly code: string;
  constructor(code: string, message = PROBLEMS[code] ?? FAILURES[code] ?? 'Himay could not do that.') {
    super(message);
    this.code = code;
  }
}

/** The key says whose scans these are. It is only looked up when something is asked. */
export type Options = {
  server: string;
  key: string | ((server: string) => Promise<string>);
  fetch?: typeof fetch;
  pause?: number;
};
type Waiting = { signal?: AbortSignal; onStatus?: (status: string) => void; most?: number };

export const isId = (text: string): boolean => /^[\w-]{22}$/.test(text);

/** Only a page that was really opened can be judged or compared. */
export function judged(report: Report): Report {
  if (report.status === 'failed') throw new HimayError(report.failure ?? 'internal');
  return report;
}

/** Waits, unless whoever asked has left. */
const rest = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((done, fail) => {
    signal?.throwIfAborted();
    const leave = () => {
      clearTimeout(timer);
      fail(signal?.reason);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', leave);
      done();
    }, ms);
    signal?.addEventListener('abort', leave, { once: true });
  });

/** Talks to a running Himay. The scanning itself never happens here. No files, so it also runs inside a server. */
export function connect({ server, key, fetch: get = fetch, pause = 400 }: Options) {
  const base = new URL(server).origin;
  let known = typeof key === 'string' ? key : undefined;
  const ask = async (path: string, init: RequestInit = {}) => {
    known ??= typeof key === 'string' ? key : await key(base);
    const headers = { ...init.headers, authorization: `Bearer ${known}` };
    try {
      const response = await get(`${base}${path}`, { ...init, headers });
      return { ok: response.ok, body: (await response.json()) as Record<string, unknown> };
    } catch (error) {
      if (init.signal?.aborted) throw error;
      throw new HimayError(
        'no-server',
        `No Himay answers at ${base}. Start it with "docker compose up", or set HIMAY_URL.`,
      );
    }
  };
  /** The report, or null while the scan is still running. */
  const read = async (id: string, signal?: AbortSignal): Promise<Report | null> => {
    const { ok, body } = await ask(`/api/scans/${id}`, signal ? { signal } : {});
    if (!ok) throw new HimayError(body.error === 'not-found' ? 'gone' : String(body.error));
    return body.schema ? Report.parse(body) : null;
  };

  return {
    server: base,
    read,
    /** The report of a scan that has ended. Says why when there is none. */
    async finished(id: string, signal?: AbortSignal): Promise<Report> {
      const report = await read(id, signal);
      if (!report) throw new HimayError('running', 'That scan is still running. Try again in a few seconds.');
      return judged(report);
    },
    async start(url: string, signal?: AbortSignal): Promise<string> {
      const { ok, body } = await ask('/api/scans', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ url }),
        ...(signal && { signal }),
      });
      if (!ok) throw new HimayError(String(body.error));
      return String(body.id);
    },
    /** Waits for a scan to end. Null when `most` milliseconds were not enough; the scan goes on. */
    async wait(id: string, { signal, onStatus, most = 90_000 }: Waiting = {}): Promise<Report | null> {
      const until = Date.now() + most;
      let turn = 0;
      for (;;) {
        const report = await read(id, signal);
        if (report || Date.now() >= until) return report;
        if (turn++ % 5 === 0) onStatus?.('The page is being opened and recorded.');
        await rest(pause, signal);
      }
    },
  };
}

export type Client = ReturnType<typeof connect>;
