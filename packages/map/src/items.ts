import type { LiveEvent, Report, Request } from '@himay/schema';
import type { Item, Leak } from './types.ts';
import { nameOf } from './words.ts';

type Started = Extract<LiveEvent, { type: 'request' }>['request'];

const personal = (sent: Started['sent']): boolean =>
  sent.some(({ kind }) => kind === 'email' || kind === 'phone');

/** Personal data that went to someone else. Rules will say more; this only decides what is drawn in red. */
const leakOf = (request: Pick<Started, 'owner' | 'sent'>): Leak =>
  request.owner.via !== 'same-site' && personal(request.sent) ? 'confirmed' : null;

const base = (request: Started | Request): Item => ({
  id: request.id,
  name: request.id === 'r0' ? 'The page itself' : nameOf(request.url),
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

/** The findings that are drawn as a thread to somewhere. The others are about the page as a whole. */
const DRAWN = new Set([
  'exposed-key',
  'hidden-service',
  'personal-data',
  'token-in-address',
  'tracker-before-choice',
]);
const SLOW = new Set(['blank-screen', 'late-main-picture', 'heavy-picture']);

export function itemsOf(report: Report): Item[] {
  const leaks = new Map<string, Leak>();
  const slow = new Set([report.vitals?.lcpRequest]);
  for (const { rule, certainty, requests } of report.findings) {
    for (const id of requests) {
      if (SLOW.has(rule)) slow.add(id);
      if (DRAWN.has(rule) && leaks.get(id) !== 'confirmed') leaks.set(id, certainty);
    }
  }
  return report.requests.map((request) => ({
    ...base(request),
    bytes: request.bytes,
    end: request.timing.end,
    failed: request.failure !== null,
    leak: leaks.get(request.id) ?? null,
    slow: slow.has(request.id),
  }));
}
