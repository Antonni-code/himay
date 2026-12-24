import { Resolver } from 'node:dns/promises';
import { isIP } from 'node:net';
import { type Deny, refuseAddress } from '@himay/address';

export type Target = { addresses: string[]; alias: string | null } | { refused: string };

export type Resolve = (host: string) => Promise<Target>;

/**
 * Looks a name up once and judges every answer. If one answer is private the whole name is refused, because a
 * name that mixes public and private answers is only ever an attack or a mistake.
 */
export function createResolve(deny: Deny, servers: string[]): Resolve {
  const resolver = new Resolver({ timeout: 2000, tries: 2 });
  if (servers.length) resolver.setServers(servers);
  return async (host) => {
    const literal = isIP(host) ? [host] : null;
    if (!literal && !/^[a-z0-9_-]+(\.[a-z0-9_-]+)+$/.test(host)) return { refused: 'name' };
    const [v4, v6, alias] = literal
      ? [literal, [], []]
      : await Promise.all([
          resolver.resolve4(host).catch(() => []),
          resolver.resolve6(host).catch(() => []),
          resolver.resolveCname(host).catch(() => []),
        ]);
    const addresses = [...v4, ...v6];
    if (!addresses.length) return { refused: 'not-found' };
    for (const address of addresses) {
      const why = refuseAddress(address, deny);
      if (why) return { refused: why };
    }
    return { addresses, alias: alias[0]?.toLowerCase() ?? null };
  };
}
