import type { Request } from '@himay/schema';
import { keepHeaders } from './headers.ts';
import { describeSent, maskUrl } from './mask.ts';
import { ownerOf } from './owner.ts';
import type { Message } from './sessions.ts';

/** A request as we store it: masked, with nothing about the answer yet. Null when it is not on the network. */
export function describeRequest(
  id: string,
  raw: string,
  type: string,
  params: Message,
  site: string,
  asked: number,
): Request | null {
  const url = URL.parse(raw);
  if (!url || !/^(?:https?|wss?):$/.test(url.protocol)) return null;
  return {
    id,
    url: maskUrl(raw.slice(0, 20_000)),
    host: url.hostname,
    method: String(params.request?.method ?? 'GET').slice(0, 12),
    type,
    initiator: null,
    initiatorKind: 'other',
    owner: ownerOf(url.hostname, site, null),
    priority: params.request?.initialPriority ?? null,
    renderBlocking: /^(?:Blocking|InBodyParserBlocking)$/.test(params.renderBlockingBehavior ?? ''),
    status: null,
    protocol: null,
    fromCache: false,
    redirectTo: null,
    timing: { asked, sent: null, firstByte: null, end: null },
    bytes: 0,
    decodedBytes: 0,
    headers: {},
    sent: describeSent(raw.slice(0, 20_000), params.request?.postData),
    failure: null,
  };
}

/** Adds what the server said. */
export function describeResponse(request: Request, response: Message, at: (seconds: number) => number): void {
  request.status = response.status;
  request.protocol = response.protocol ?? null;
  request.fromCache = Boolean(response.fromDiskCache || response.fromPrefetchCache);
  request.headers = keepHeaders(response.headers ?? {});
  const { timing } = response;
  if (!(timing?.requestTime > 0)) return;
  const after = (ms: number) => at(timing.requestTime + Math.max(0, ms) / 1000);
  request.timing.sent = after(timing.sendStart);
  request.timing.firstByte = after(timing.receiveHeadersStart ?? timing.receiveHeadersEnd);
}
