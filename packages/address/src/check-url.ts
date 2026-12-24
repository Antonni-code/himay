import { isIP } from 'node:net';
import { parseDeny, refuseAddress, refusePort } from './address.ts';

export type UrlProblem = 'not-an-address' | 'scheme' | 'credentials' | 'port' | 'private';

const none = parseDeny([]);

/**
 * A quick, friendly answer for the person typing. It is NOT the defence: names are judged by apps/egress at the
 * moment of connecting, because a name can answer differently a second later.
 */
export function checkUrl(input: string): { url: URL } | { problem: UrlProblem } {
  const text = input.trim();
  if (!text || text.length > 2000) return { problem: 'not-an-address' };
  const scheme = /^([a-z][a-z0-9+.-]*):(?!\d+(?:[/?#]|$))/i.exec(text)?.[1]?.toLowerCase();
  if (scheme && scheme !== 'http' && scheme !== 'https') return { problem: 'scheme' };
  let url: URL;
  try {
    url = new URL(scheme ? text : `https://${text}`);
  } catch {
    return { problem: 'not-an-address' };
  }
  if (url.username || url.password) return { problem: 'credentials' };
  const host = url.hostname.replace(/^\[|\]$/g, '').replace(/\.$/, '');
  if (isIP(host)) {
    if (refuseAddress(host, none)) return { problem: 'private' };
  } else if (host === 'localhost' || /\.(localhost|local|internal|lan|home\.arpa)$/.test(host)) {
    return { problem: 'private' };
  } else if (!/^[a-z0-9_-]+(\.[a-z0-9_-]+)+$/.test(host)) {
    return { problem: 'not-an-address' };
  }
  if (refusePort(Number(url.port || (url.protocol === 'http:' ? 80 : 443)))) return { problem: 'port' };
  url.hash = '';
  return { url };
}
