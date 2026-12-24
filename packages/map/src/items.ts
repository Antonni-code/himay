import type { LiveEvent, Report, Request } from '@himay/schema';
import type { Item, Leak } from './types.ts';

type Started = Extract<LiveEvent, { type: 'request' }>['request'];

const last = (url: string): string => {
  const [path = '', query] = url.replace(/^\w+:\/\//, '').split('?');
  const parts = path.split('/').filter(Boolean);
  return parts.length > 1 ? (parts.at(-1) as string) : query ? `${path}?…` : path;
};

const personal = (sent: Started['sent']): boolean =>
  sent.some(({ kind }) => kind === 'email' || kind === 'phone');

/** Personal data that went to someone else. Rules will say more; this only decides what is drawn in red. */
const leakOf = (request: Pick<Started, 'owner' | 'sent'>): Leak =>
  request.owner.via !== 'same-site' && personal(request.sent) ? 'confirmed' : null;

const base = (request: Started | Request): Item => ({
  id: request.id,
  name: request.id === 'r0' ? 'The page itself' : last(request.url),
  url: request.url,
  type: request.type,
  initiator: request.initiator,
  owner: request.owner.name,
  self: request.owner.via === 'same-site',
  bytes: 0,
  start: request.timing.asked,
  end: null,
  failed: false,
  leak: leakOf(request),
  slow: false,
});

/** Applies one live event to the requests seen so far. */
export function addEvent(items: Map<string, Item>, event: LiveEvent): void {
  if (event.type === 'request') items.set(event.request.id, base(event.request));
  if (event.type !== 'end') return;
  const item = items.get(event.id);
  if (item) items.set(event.id, { ...item, end: event.at, bytes: event.bytes, failed: event.failed });
}

/** Keys that are often public by design are only a possible leak. */
const OFTEN_PUBLIC = new Set(['Google API key', 'signed token']);

export function itemsOf(report: Report): Item[] {
  const keys = new Map<string, Leak>();
  for (const { kind, request, detail } of report.facts) {
    if (kind !== 'exposed-key' || keys.get(request) === 'confirmed') continue;
    keys.set(request, OFTEN_PUBLIC.has(detail) ? 'possible' : 'confirmed');
  }
  return report.requests.map((request) => {
    const item = base(request);
    return {
      ...item,
      bytes: request.bytes,
      end: request.timing.end,
      failed: request.failure !== null,
      leak: item.leak ?? keys.get(request.id) ?? null,
      slow: request.renderBlocking || request.id === report.vitals?.lcpRequest,
    };
  });
}
