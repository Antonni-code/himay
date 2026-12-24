import type { IncomingMessage } from 'node:http';

const TRUST_PROXY = process.env.TRUST_PROXY === '1';

/** Anyone can write X-Forwarded-For, so it counts only behind a proxy of ours, and then only its last entry. */
export function callerAddress(request: IncomingMessage, trust = TRUST_PROXY): string {
  const forwarded = trust
    ? String(request.headers['x-forwarded-for'] ?? '')
        .split(',')
        .at(-1)
        ?.trim()
    : '';
  const address = (forwarded || request.socket.remoteAddress || 'unknown').replace(/^::ffff:/, '');
  // One home or phone usually owns a whole /64, so counting single IPv6 addresses would count nothing.
  return address.includes(':') ? `${expand(address).slice(0, 4).join(':')}::/64` : address;
}

function expand(address: string): string[] {
  const [head = '', tail] = address.split('::');
  const left = head.split(':').filter(Boolean);
  const right = (tail ?? '').split(':').filter(Boolean);
  const gap = tail === undefined ? 0 : Math.max(0, 8 - left.length - right.length);
  return [...left, ...Array<string>(gap).fill('0'), ...right].map((part) =>
    Number.parseInt(part, 16).toString(16),
  );
}

/** The key that proves a scan is yours: a cookie in a browser, a bearer token everywhere else. */
export function readerOf(request: IncomingMessage): string | null {
  const bearer = /^Bearer ([\w-]{22})$/.exec(request.headers.authorization ?? '')?.[1];
  return bearer ?? /(?:^|; )himay_reader=([\w-]{22})(?:;|$)/.exec(request.headers.cookie ?? '')?.[1] ?? null;
}
