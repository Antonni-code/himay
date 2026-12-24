import type { Finding, Report, Request } from '@himay/schema';
import { nameOf } from '@himay/schema/words';

export type Recording = Omit<Report, 'findings'>;
export type Rule = (page: Page) => Finding[];
export type Page = ReturnType<typeof readPage>;

/** What most rules ask of a recording. */
export function readPage(recording: Recording) {
  const { requests, finalUrl } = recording;
  const byId = new Map(requests.map((request) => [request.id, request]));
  const main = requests.find(({ url }) => url === finalUrl) ?? requests[0];
  const outside = requests.filter(({ owner }) => owner.via !== 'same-site');
  return {
    ...recording,
    byId,
    main,
    outside,
    own: requests.filter(({ owner }) => owner.via === 'same-site'),
    arrived: main?.timing.end ?? main?.timing.firstByte ?? 0,
    total: sum(requests),
  };
}

export const sum = (requests: Request[]): number => requests.reduce((all, { bytes }) => all + bytes, 0);

export const clamp = (value: number): number => Math.max(0, Math.min(1, value));

export function group<T>(list: T[], key: (item: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of list) {
    const name = key(item);
    const known = groups.get(name);
    if (known) known.push(item);
    else groups.set(name, [item]);
  }
  return groups;
}

/** "A, B and 3 others" */
export function names(list: string[], most = 3): string {
  const all = [...new Set(list)];
  const shown = all.length > most ? all.slice(0, most - 1) : all;
  const left = all.length - shown.length;
  const parts = left ? [...shown, `${left} others`] : shown;
  return parts.length < 2 ? (parts[0] ?? '') : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`;
}

/** A file name that can sit inside quotes in an example. */
export const src = (request: Request): string => nameOf(request.url).replace(/["\\<>]/g, '');

/** A file name short enough for a sentence. The ends tell files apart, so the middle goes. */
export const called = (url: string): string => {
  const name = nameOf(url);
  return name.length > 44 ? `${name.slice(0, 26)}…${name.slice(-16)}` : name;
};

export const nameIn = (page: Page, request: Request): string =>
  request === page.main ? 'the page' : called(request.url);

/** An address without what changes on every build or visit, so the same file is recognised next time. */
export const steady = (url: string): string =>
  url
    .replace(/^\w+:\/\//, '')
    .replace(/\?.*$/, '')
    .replace(/([._-])(?=[\w-]*\d)[\w-]{8,}(?=\.\w+$)/g, '$1*')
    .replace(/[0-9a-f]{12,}/gi, '*')
    .replace(/\d+(?:\.\d+)+/g, '*');

type Told = Omit<Finding, 'fingerprint' | 'evidence' | 'impact'> & {
  /** What the finding is about, as it will still be called after a new build. Empty when a page can have only one. */
  about: string;
  impact: number;
  evidence: [request: Request, field: string, value: string | number | boolean | null][];
};

const cut = (text: string, most: number) => (text.length > most ? `${text.slice(0, most - 1)}…` : text);

export function finding({ about, evidence, impact, requests, title, detail, ...told }: Told): Finding {
  return {
    ...told,
    title: cut(title, 200),
    detail: cut(detail, 800),
    impact: Math.round(clamp(impact) * 1000) / 1000,
    fingerprint: about ? `${told.rule}:${about}` : told.rule,
    requests: [...new Set(requests)].slice(0, 300),
    evidence: evidence.slice(0, 40).map(([request, field, value]) => ({ request: request.id, field, value })),
  };
}
