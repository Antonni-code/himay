import ipaddr from 'ipaddr.js';

/** Public by range, but answered by the cloud host itself. */
const METADATA = ['168.63.129.16/32'];

const PORTS = new Set([80, 443]);

export type Deny = [ipaddr.IPv4 | ipaddr.IPv6, number][];

export const parseDeny = (list: string[]): Deny =>
  [...METADATA, ...list].filter(Boolean).map((range) => ipaddr.parseCIDR(range));

/**
 * Returns why an address is refused, or null when it is an ordinary public one.
 * Allow-list, not block-list: anything ipaddr.js does not call "unicast" is refused, which includes private,
 * loopback, link-local, carrier NAT, reserved and every IPv6 form that hides an IPv4 address.
 */
export function refuseAddress(text: string, deny: Deny): string | null {
  if (!ipaddr.isValid(text)) return 'not-an-address';
  const address = ipaddr.parse(text);
  const range = address.range();
  if (range !== 'unicast') return range;
  if (address.kind() === 'ipv6' && !address.match(ipaddr.parseCIDR('2000::/3') as [ipaddr.IPv6, number]))
    return 'reserved';
  const hit = deny.some(
    ([base, bits]) => base.kind() === address.kind() && address.match(base as never, bits),
  );
  return hit ? 'denied-range' : null;
}

export const refusePort = (port: number): string | null => (PORTS.has(port) ? null : 'port');

/** Splits "host:port" as it appears in a CONNECT line. */
export function splitAuthority(authority: string): { host: string; port: number } | null {
  const match = /^(?:\[([0-9a-f:.]+)\]|([^:[\]/@\s]+)):(\d{1,5})$/i.exec(authority);
  const host = match?.[1] ?? match?.[2];
  return host ? { host: host.toLowerCase().replace(/\.$/, ''), port: Number(match?.[3]) } : null;
}
