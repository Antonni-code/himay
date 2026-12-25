import type { Picture, Request } from '@himay/schema';
import { SCHEMA } from '@himay/schema';
import type { Recording } from '../src/index.ts';

type More = Partial<Omit<Request, 'timing' | 'owner'>> & {
  timing?: Partial<Request['timing']>;
  owner?: Partial<Request['owner']>;
};

let next = 0;
export function request(url: string, { timing, owner, ...more }: More = {}): Request {
  return {
    id: `r${next++}`,
    url,
    host: new URL(url).hostname,
    method: 'GET',
    type: 'Script',
    initiator: 'r0',
    initiatorKind: 'parser',
    priority: 'High',
    renderBlocking: false,
    status: 200,
    protocol: 'h2',
    fromCache: false,
    redirectTo: null,
    bytes: 1000,
    decodedBytes: 1000,
    headers: { 'cache-control': 'max-age=31536000', 'content-encoding': 'br' },
    sent: [],
    failure: null,
    ...more,
    owner: { name: 'This site', via: 'same-site', ...owner },
    timing: { asked: 100, sent: 110, firstByte: 150, end: 200, ...timing },
  };
}

export const outside = (url: string, name: string, category: string | undefined, more: More = {}): Request =>
  request(url, { ...more, owner: { name, via: 'third-party-web', ...(category && { category }) } });

export const picture = (of: Request, more: Partial<Picture> = {}): Picture => ({
  request: of.id,
  natural: [1200, 600],
  shown: [1200, 600],
  lazy: false,
  priority: 'auto',
  first: true,
  ...more,
});

const SAFE = {
  'strict-transport-security': 'max-age=31536000',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'x-frame-options': 'DENY',
  'content-encoding': 'br',
};

/** A page no rule has anything to say about, plus what a test adds. */
export function page(add: Request[] = [], more: Partial<Recording> = {}, main: More = {}): Recording {
  const home = request('https://shop.example/', {
    type: 'Document',
    initiator: null,
    headers: SAFE,
    ...main,
  });
  const start = { asked: 0, sent: 5, firstByte: 80, end: 100, ...main.timing };
  const document = { ...home, id: 'r0', timing: start };
  return {
    schema: SCHEMA,
    id: 'A'.repeat(22),
    url: document.url,
    finalUrl: document.url,
    scannedAt: '2026-12-24T00:00:00.000Z',
    status: 'complete',
    limits: [],
    failure: null,
    conditions: {
      lab: true,
      browser: 'Chromium',
      viewport: [1366, 850],
      country: null,
      consent: 'none given',
      http3: false,
      serviceWorkers: 'blocked',
      durationMs: 3000,
    },
    vitals: { ttfb: 80, fcp: 200, lcp: 300, lcpRequest: null, cls: 0, tbt: 0, domReady: 200, load: 300 },
    requests: [document, ...add.map((each) => (each.id === 'r0' ? { ...each, id: 'r9999' } : each))],
    facts: [],
    cookies: [],
    storage: [],
    consoleErrors: [],
    contacts: [],
    pictures: [],
    ...more,
  };
}
