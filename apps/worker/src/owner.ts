import { createRequire } from 'node:module';
import type { Owner } from '@himay/schema';
import { getDomain } from 'tldts';

type Entity = { name: string; category?: string };
const { getEntity } = createRequire(import.meta.url)('third-party-web/nostats-subset') as {
  getEntity: (url: string) => Entity | undefined;
};

export const siteOf = (host: string): string => getDomain(host, { allowPrivateDomains: true }) ?? host;

const known = (host: string): Entity | undefined => getEntity(`https://${host}/`);

/** Says who runs a host only when something shows it. A service hiding behind the site's own name is named too. */
export function ownerOf(host: string, site: string, alias: string | null): Owner {
  if (siteOf(host) === site) {
    const behind = alias && siteOf(alias) !== site ? known(alias) : undefined;
    if (alias && behind && behind.category !== 'cdn' && behind.category !== 'hosting') {
      return {
        name: behind.name,
        via: 'dns-alias',
        alias,
        ...(behind.category && { category: behind.category }),
      };
    }
    return { name: 'This site', via: 'same-site', ...(alias && { alias }) };
  }
  const direct = known(host);
  if (direct)
    return {
      name: direct.name,
      via: 'third-party-web',
      ...(direct.category && { category: direct.category }),
    };
  const behind = alias ? known(alias) : undefined;
  if (alias && behind)
    return {
      name: behind.name,
      via: 'dns-alias',
      alias,
      ...(behind.category && { category: behind.category }),
    };
  return { name: siteOf(host), via: 'unknown', ...(alias && { alias }) };
}
