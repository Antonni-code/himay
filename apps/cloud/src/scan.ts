import { DurableObject, exports } from 'cloudflare:workers';
import type { LiveEvent, Report } from '@himay/schema';
import { createBatch } from '../../worker/src/events.ts';
import { failed, type Job } from '../../worker/src/job.ts';
import { scan } from '../../worker/src/scan.ts';
import { check, type Result, VERSION } from './check.ts';
import { hash } from './door.ts';
import { type Batch, createAudience } from './events.ts';
import { createLedger } from './gate.ts';
import { KEEP_LONG_MS, KEEP_MS } from './limits.ts';
import { lookUp } from './names.ts';
import { openCloudTab } from './tab.ts';

export const CHECK = 'check';
const HARD_MS = 30_000;
/** Storage takes 8 MB at a time, and a page can be built to make a longer report. */
const PIECE = 1_000_000;
const NONE = new Response(null, { status: 404 });
type About = { id: string; masked: string; reader: string; status: string; ends: number };

/** One scan: it does the work, tells whoever is watching, keeps the report for its owner and then forgets it. */
export class Scan extends DurableObject<Env> {
  readonly #audience = createAudience();
  #ticket = '';

  async begin(ask: {
    id: string;
    url: string;
    masked: string;
    reader: string;
    starts: number;
  }): Promise<void> {
    const { id, url, masked, starts } = ask;
    const reader = await hash(ask.reader);
    const { kv } = this.ctx.storage;
    kv.put<About>('about', { id, masked, reader, status: 'queued', ends: Date.now() + KEEP_MS });
    kv.put('address', url);
    await this.ctx.storage.setAlarm(starts);
  }

  /** The Worker in front has only 10 ms of computing time, so the answer is made here. */
  async read(reader: string, after: number | null): Promise<Response> {
    const about = this.ctx.storage.kv.get<About>('about');
    // The same answer for a stranger as for a missing scan, so nobody can learn that one exists.
    if (!about || about.ends < Date.now() || (await hash(reader)) !== about.reader) return NONE.clone();
    const { kv } = this.ctx.storage;
    const { id, masked, status } = kv.get<About>('about') ?? about;
    if (after === null)
      return new Response(this.#kept() || JSON.stringify({ id, url: masked, status }), {
        headers: { 'content-type': 'application/json; charset=utf-8' },
      });
    const past = [...kv.list<Batch>({ prefix: 'events ' })].map(([, batch]) => batch);
    return this.#audience.watch(after, past, status);
  }

  /** One object does this for everybody, and keeps the answer for a day. */
  async check(id: string, starts: number, home: string): Promise<Result> {
    await new Promise((done) => setTimeout(done, starts - Date.now()));
    const door = exports.Door.getByName('door');
    // Somebody else may have asked while this one waited.
    const last = this.checked();
    if (last) {
      await door.leave(id, 0);
      return last;
    }
    const start = Date.now();
    this.#ticket = crypto.randomUUID();
    const tries = await check(this.env.BROWSER, home, this.#ticket).finally(() => {
      this.#ticket = '';
      return door.leave(id, Math.ceil((Date.now() - start) / 1000));
    });
    const result = { at: new Date(start).toISOString(), tries };
    this.ctx.storage.kv.put('check', { result, version: VERSION });
    return result;
  }

  expects(ticket: string): boolean {
    return this.#ticket !== '' && ticket === this.#ticket;
  }

  checked(): Result | null {
    const last = this.ctx.storage.kv.get<{ result: Result; version: string }>('check');
    if (last?.version !== VERSION) return null;
    return Date.parse(last.result.at) > Date.now() - 86_400_000 ? last.result : null;
  }

  override async alarm(): Promise<void> {
    const { kv } = this.ctx.storage;
    const about = kv.get<About>('about');
    const url = kv.get<string>('address');
    if (!about) return;
    if (about.status === 'queued' && url) {
      this.#mark('running');
      // As typed, it may hold a secret. It is only needed in memory from here on.
      kv.delete('address');
      await this.#work({ id: about.id, url });
    } else if (about.status === 'running') {
      // Cloudflare restarted this object in the middle of the scan.
      this.#finish(failed({ id: about.id, url: about.masked }, 'internal'), 1_000_000);
    } else await this.ctx.storage.deleteAll();
  }

  async #work(job: Job): Promise<void> {
    let next = 1;
    const events = createBatch(async (from, list) => {
      next = from + list.length;
      const batch = { from, events: list };
      this.ctx.storage.kv.put(`events ${String(from).padStart(7, '0')}`, batch);
      this.#audience.tell(batch);
    });
    events.add({ type: 'status', status: 'running' });
    const start = Date.now();
    let used = false;
    const report = await this.#look(job, events.add, () => {
      used = true;
    }).catch((error: Error) => {
      // Never the message as it came: it may quote an address. Where it happened is ours to know.
      const where = error.stack?.split('\n').filter((line) => /^\s+at /.test(line)) ?? [];
      console.error(`scan ${job.id} failed: ${error.name}\n${where.slice(0, 4).join('\n')}`);
      return failed(job, 'internal');
    });
    const seconds = used ? Math.ceil((Date.now() - start) / 1000) : 0;
    await exports.Door.getByName('door').leave(job.id, seconds, report.status !== 'failed');
    await events.end();
    this.#finish(report, next);
    console.log(`scan ${job.id} ${report.status} ${report.requests.length} requests ${seconds} s of browser`);
  }

  async #look(job: Job, emit: (event: LiveEvent) => void, using: () => void): Promise<Report> {
    const host = new URL(job.url).hostname.replace(/\.$/, '');
    const target = await lookUp(this.env.NAMES, host, true);
    if ('refused' in target)
      return failed(job, target.refused === 'not-found' ? 'not-found' : 'refused-address');
    const gate = createLedger((name, both) => lookUp(this.env.NAMES, name, both));
    let timer: ReturnType<typeof setTimeout> | undefined;
    let tab: Awaited<ReturnType<typeof openCloudTab>> | undefined;
    const late = new Promise<never>((_, fail) => {
      timer = setTimeout(() => fail(new Error('hard stop')), HARD_MS);
    });
    const run = scan({
      ...job,
      gate,
      open: async () => {
        using();
        tab = await openCloudTab(this.env.BROWSER, gate.leadsOut);
        return tab;
      },
      emit: (event) => {
        gate.hear(event);
        emit(event);
      },
    });
    run.catch(() => {});
    try {
      return await Promise.race([run, late]);
    } finally {
      clearTimeout(timer);
      await tab?.close();
    }
  }

  /** The report is kept before anyone hears that it is done. */
  #finish(report: Report, next: number): void {
    const { kv } = this.ctx.storage;
    const text = JSON.stringify(report);
    for (let at = 0; at < text.length; at += PIECE)
      kv.put(`report ${String(at).padStart(9, '0')}`, text.slice(at, at + PIECE));
    this.#mark(report.status, text.length > PIECE ? Date.now() + KEEP_LONG_MS : undefined);
    this.#audience.tell({ from: next, events: [{ type: 'status', status: report.status }] });
    for (const [key] of [...kv.list({ prefix: 'events ' })]) kv.delete(key);
    void this.ctx.storage.setAlarm(kv.get<About>('about')?.ends ?? Date.now());
  }

  #kept(): string {
    return [...this.ctx.storage.kv.list<string>({ prefix: 'report ' })].map(([, piece]) => piece).join('');
  }

  #mark(status: string, ends?: number): void {
    const about = this.ctx.storage.kv.get<About>('about');
    if (about) this.ctx.storage.kv.put<About>('about', { ...about, status, ends: ends ?? about.ends });
  }
}
