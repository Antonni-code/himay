import type { IncomingMessage } from 'node:http';
import { isIP } from 'node:net';

const TRUST_PROXY = process.env.TRUST_PROXY === '1';

/** Anyone can write X-Forwarded-For, so it counts only behind a proxy of ours, and then only its last entry. */
export function callerAddress(request: IncomingMessage, trust = TRUST_PROXY): string {
  const forwarded = trust
    ? String(request.headers['x-forwarded-for'] ?? '')
        .split(',')
        .at(-1)
        ?.trim()
    : '';
  return homeOf(forwarded || request.socket.remoteAddress || 'unknown');
}

/**
 * A web page can give its own name the address of this computer and then talk to Himay as if it belonged to it. The
 * browser still sends that name along. So on your own computer Himay answers only to names nobody can buy.
 */
export function isCalledRight({ headers }: IncomingMessage, trust = TRUST_PROXY): boolean {
  const host =
    URL.parse(`http://${headers.host}`)
      ?.hostname.replace(/^\[|\]$/g, '')
      .replace(/\.$/, '') ?? '';
  return (
    trust ||
    isIP(host) > 0 ||
    /^[a-z0-9-]+$/.test(host) ||
    /\.(?:localhost|local|lan|internal|home\.arpa)$/.test(host)
  );
}

/** One home or phone usually owns a whole /64, so counting single IPv6 addresses would count nothing. */
export function homeOf(ip: string): string {
  const address = ip.replace(/^::ffff:/, '');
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
export function readerOf({
  headers,
}: {
  headers: { authorization?: string; cookie?: string };
}): string | null {
  const bearer = /^Bearer ([\w-]{22})$/.exec(headers.authorization ?? '')?.[1];
  return bearer ?? /(?:^|; )himay_reader=([\w-]{22})(?:;|$)/.exec(headers.cookie ?? '')?.[1] ?? null;
}
