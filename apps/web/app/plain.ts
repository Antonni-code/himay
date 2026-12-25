import type { Item } from '@himay/map';
import type { Report, Request } from '@himay/schema';
import { size, time } from '@himay/schema/words';

const SPANS: [seconds: number, one: string][] = [
  [31_536_000, 'year'],
  [2_592_000, 'month'],
  [86_400, 'day'],
  [3600, 'hour'],
  [60, 'minute'],
];
/** "a year", "3 days" */
export function span(seconds: number): string {
  // A year is often written as 365 days and a month as 30, so a little less still counts.
  const [unit, one] = SPANS.find(([length]) => seconds >= length * 0.98) ?? [1, 'second'];
  const many = Math.max(1, Math.round(seconds / unit));
  return many === 1 ? (one === 'hour' ? 'an hour' : `a ${one}`) : `${many} ${one}s`;
}

/** What the answer said about keeping the file, for someone who never heard of a cache. */
export function kept({ headers }: Pick<Request, 'headers'>): string {
  const rule = headers['cache-control'] ?? '';
  const seconds = Number(/(?:^|[\s,])max-age=(\d+)/.exec(rule)?.[1] ?? Number.NaN);
  if (/no-store/.test(rule)) return 'Browsers may not keep it, so every visit downloads it again.';
  if (/no-cache/.test(rule) || seconds === 0) return 'Browsers ask on every visit whether it has changed.';
  if (seconds > 0) return `Browsers may keep it for ${span(seconds)}, so a second visit is quicker.`;
  return 'It does not say how long browsers may keep it.';
}

const lost = (request: Request) =>
  request.failure !== null || (request.status ?? 0) >= 400
    ? request.status === 404 || request.status === 410
      ? 'It never arrived: the server has nothing at this address.'
      : 'It never arrived.'
    : null;

/** One request as a few sentences. The exact values are shown under them. */
export function story(item: Item, request: Request | undefined, vitals: Report['vitals'] = null): string[] {
  const start = `The page asked for it after ${time(item.start)}`;
  if (!request) return [item.end === null ? `${start}. The answer is still on its way.` : `${start}.`];
  const { firstByte, end } = request.timing;
  const missing = lost(request);
  const packed = request.decodedBytes > request.bytes * 1.2;
  const main = vitals?.lcpRequest === item.id ? vitals.lcp : null;
  return [
    firstByte !== null && end !== null
      ? `${start}, waited ${time(Math.max(0, firstByte - item.start))} for an answer, and had all of it at ${time(end)}.`
      : `${start}.`,
    missing,
    !missing &&
      request.bytes > 0 &&
      `It weighs ${size(request.bytes)}${packed ? `, packed. Opened it is ${size(request.decodedBytes)}` : ''}.`,
    request.renderBlocking && 'Nothing could be shown on screen before it arrived.',
    main !== null && `It is the largest thing on the first screen, and appeared at ${time(main)}.`,
    !missing && request.method === 'GET' && item.type !== 'Document' && kept(request),
  ].filter((line): line is string => typeof line === 'string');
}
