import type { Fact, LiveEvent, Request } from '@himay/schema';
import { createComplaints } from './complaints.ts';
import { factsIn } from './facts.ts';
import { createInitiators } from './initiators.ts';
import { MAX_BODIES, MAX_BODY, MAX_KEPT, MAX_REQUESTS } from './limits.ts';
import { siteOf } from './owner.ts';
import { describeRequest, describeResponse } from './request.ts';
import { createScrubber } from './scrub.ts';
import type { Message, Send } from './sessions.ts';

const READ = new Set(['Document', 'Script', 'XHR', 'Fetch']);

type Live = { public: Request; open: boolean; body: boolean };

/** Turns Chromium's messages into a recording. Raw values never leave this closure. */
export function createRecorder(host: string, emit: (event: LiveEvent) => void) {
  const live = new Map<string, Live>();
  const requests: Request[] = [];
  const facts: Fact[] = [];
  const complaints = createComplaints();
  const byRaw = new Map<string, string>();
  const initiators = createInitiators(byRaw);
  const scrubber = createScrubber();
  const reading = new Set<Promise<void>>();
  const rawHeaders = new Map<string, Record<string, string>>();
  let zero: number | null = null;
  let site = siteOf(host);
  let bodies = 0;
  let mainFrame: string | null = null;
  const state = {
    full: false,
    kept: 0,
    lastNews: performance.now(),
    /** What came in so far. An answer that is still coming counts unpacked, because its real size is told last. */
    bytes: 0,
    loadedAt: null as number | null,
    main: null as Request | null,
  };

  const at = (seconds: number): number => {
    zero ??= seconds;
    return Math.min(120_000, Math.max(0, Math.round((seconds - zero) * 10_000) / 10));
  };
  const answered = (request: Request, response: Message) => {
    describeResponse(request, response, at);
    state.kept += JSON.stringify(request.headers).length;
    if (state.kept > MAX_KEPT) request.headers = {};
  };
  const finish = (key: string, time: number | null, failure: string | null) => {
    const entry = live.get(key);
    if (!entry?.open) return;
    entry.open = false;
    entry.public.timing.end = time;
    entry.public.failure = failure;
    const { id, bytes, status } = entry.public;
    emit({ type: 'end', id, at: time ?? 0, bytes, status, failed: failure !== null });
  };

  const begin = (
    key: string,
    raw: string,
    type: string,
    params: Message,
    from: string | null,
    kind: string,
  ) => {
    state.full ||= requests.length >= MAX_REQUESTS || state.kept > MAX_KEPT;
    if (state.full) return;
    const asked = at(params.timestamp ?? zero ?? 0);
    const request = describeRequest(`r${requests.length}`, raw, type, params, site, asked);
    if (!request) return;
    request.initiator = from;
    request.initiatorKind = kind;
    scrubber.learn(raw, params.request?.postData);
    requests.push(request);
    state.kept += JSON.stringify(request).length;
    live.set(key, { public: request, open: true, body: READ.has(type) });
    if (raw.length < 8000) byRaw.set(raw, request.id);
    const { id, host: name, initiator, owner, timing } = request;
    const sent = request.sent.filter(({ kind: what }) => what === 'email' || what === 'phone');
    const news = { id, url: request.url, host: name, type, initiator, owner, timing: { ...timing }, sent };
    emit({ type: 'request', request: news });
    return request;
  };

  const read = async (key: string, entry: Live, headers: Record<string, string>, send: Send) => {
    const { decodedBytes } = entry.public;
    if (!entry.body || decodedBytes > MAX_BODY || bodies > MAX_BODIES || facts.length >= 100) return;
    bodies += decodedBytes;
    const reply = await send('Network.getResponseBody', { requestId: key }).catch(() => null);
    if (!reply || reply.base64Encoded) return;
    const found = factsIn(entry.public.id, reply.body, headers);
    scrubber.add(found.values);
    facts.push(...found.facts.slice(0, 100 - facts.length));
  };

  const hear = (method: string, params: Message, send: Send): void => {
    const key: string = params.requestId;
    const entry = live.get(key);
    if (method.startsWith('Network.')) state.lastNews = performance.now();
    switch (method) {
      case 'Network.requestWillBeSent': {
        let from = initiators.of(params);
        let kind = String(params.initiator?.type ?? 'other');
        if (params.redirectResponse && entry) {
          answered(entry.public, params.redirectResponse);
          entry.public.bytes = Math.max(0, Math.round(params.redirectResponse.encodedDataLength ?? 0));
          finish(key, at(params.timestamp), null);
          from = entry.public.id;
          kind = 'redirect';
        }
        const request = begin(key, params.request.url, params.type ?? 'Other', params, from, kind);
        if (request && entry && params.redirectResponse) entry.public.redirectTo = request.id;
        // A file that holds back a frame does not hold back the page.
        if (request && mainFrame && params.frameId !== mainFrame) request.renderBlocking = false;
        if (request && params.type === 'Document' && params.frameId) {
          mainFrame ??= params.frameId;
          initiators.document(params.frameId, request.id);
          if (params.frameId === mainFrame) {
            request.initiator = kind === 'redirect' ? from : null;
            state.main = request;
            state.loadedAt = null;
            site = siteOf(request.host);
          }
        }
        return;
      }
      case 'Network.webSocketCreated':
        begin(key, params.url, 'WebSocket', params, initiators.of(params), 'script');
        return;
      case 'Network.responseReceived':
        if (!entry) return;
        answered(entry.public, params.response);
        rawHeaders.set(key, params.response.headers ?? {});
        return;
      case 'Network.requestServedFromCache':
        if (entry) entry.public.fromCache = true;
        return;
      case 'Network.dataReceived':
        if (!entry) return;
        entry.public.decodedBytes += params.dataLength;
        entry.public.bytes += params.encodedDataLength;
        state.bytes += params.dataLength;
        return;
      case 'Network.webSocketClosed':
      case 'Network.loadingFinished': {
        if (!entry) return;
        entry.public.bytes = Math.max(0, Math.round(params.encodedDataLength ?? 0));
        state.bytes += entry.public.bytes - entry.public.decodedBytes;
        finish(key, at(params.timestamp), null);
        const task = read(key, entry, rawHeaders.get(key) ?? {}, send).finally(() => reading.delete(task));
        reading.add(task);
        rawHeaders.delete(key);
        return;
      }
      case 'Network.loadingFailed':
        finish(
          key,
          at(params.timestamp),
          String(params.blockedReason || params.errorText || 'failed').slice(0, 120),
        );
        return;
      case 'Page.lifecycleEvent':
        if (params.frameId !== mainFrame) return;
        if (params.name === 'load') {
          state.loadedAt = performance.now();
          emit({ type: 'vital', name: 'load', at: at(params.timestamp) });
        } else if (params.name === 'firstContentfulPaint')
          emit({ type: 'vital', name: 'fcp', at: at(params.timestamp) });
        return;
      case 'Runtime.exceptionThrown':
        complaints.add(params.exceptionDetails?.exception?.description ?? params.exceptionDetails?.text);
        return;
      case 'Runtime.consoleAPICalled':
        if (params.type === 'error')
          complaints.add(params.args?.map((arg: Message) => arg.value ?? arg.description ?? '').join(' '));
        return;
      case 'Log.entryAdded':
        if (params.entry.level === 'error') complaints.add(`${params.entry.text} ${params.entry.url ?? ''}`);
    }
  };
  return {
    hear,
    state,
    requests,
    facts,
    consoleErrors: complaints.list,
    scrub: scrubber.scrub,
    site: () => site,
    idFor: (raw: string) => byRaw.get(raw) ?? null,
    /** WebSockets and event streams stay open by design, so they do not count as loading. */
    waiting: () =>
      [...live.values()].filter(
        (entry) => entry.open && !/^(?:WebSocket|EventSource)$/.test(entry.public.type),
      ).length,
    settle: () => Promise.race([Promise.allSettled(reading), new Promise((done) => setTimeout(done, 1500))]),
  };
}

export type Recorder = ReturnType<typeof createRecorder>;
