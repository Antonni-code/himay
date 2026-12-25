import type { Finding, Report } from '@himay/schema';
import { count } from '@himay/schema/words';
import { sum } from './page.ts';
import { isLeak, verdict } from './verdict.ts';

export type Shared = {
  /** Null while the site's name is hidden. */
  site: string | null;
  findings: { text: string; leak: boolean; certainty: Finding['certainty'] }[];
  requests: number;
  bytes: number;
  services: number;
  /** The scan stopped before the page was finished, so every number is "at least". */
  cut: boolean;
  /** What to call each owner in public. */
  owners: Map<string, string>;
};

type Say = (finding: Finding, services: number) => string;
/** These titles hold measured numbers and nothing else. */
const asIs: Say = ({ title }) => title;

/**
 * What each rule may say in public. No file, address, field or place, because a picture of a leak must not be a map to
 * it. A rule that is missing here is left out of what is shared.
 */
export const IN_PUBLIC: Record<string, Say> = {
  'blank-screen': asIs,
  'broken-request': asIs,
  'dev-build': asIs,
  'direct-database': () => 'The page reads straight from its database.',
  'duplicate-file': asIs,
  'exposed-key': ({ certainty }) =>
    certainty === 'confirmed' ? 'Anyone can read a secret in the code.' : 'A key is readable in the code.',
  'frozen-page': asIs,
  'heavy-picture': asIs,
  'hidden-service': () => "An outside service runs under the site's own name.",
  'late-main-picture': asIs,
  'missing-headers': asIs,
  'not-compressed': asIs,
  'not-encrypted': asIs,
  'not-kept': asIs,
  'outside-weight': asIs,
  'own-computer': asIs,
  'personal-data': ({ fingerprint }, services) =>
    `${fingerprint.endsWith('phone') ? 'A phone number' : 'An email address'} is sent to ${count(services, 'outside service')}.`,
  'repeated-request': ({ requests }) => `The same thing is asked for ${requests.length} times.`,
  'source-map': asIs,
  'token-in-address': () => 'Long secret-looking values travel in web addresses.',
  'tracker-before-choice': (_, services) =>
    `${count(services, 'tracking service')} ${services === 1 ? 'hears' : 'hear'} about the visit before anyone agrees.`,
  'weak-cookie': asIs,
};

const plain = (name: string) => name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

/** The part of a report that is fit to be seen by anyone. */
export function forSharing(report: Report, named: boolean): Shared {
  const { requests, findings, finalUrl, status } = report;
  const byId = new Map(requests.map((request) => [request.id, request]));
  const outside = requests.filter(({ owner }) => owner.via !== 'same-site');
  const main = requests.find(({ url }) => url === finalUrl) ?? requests[0];
  const own = (main?.host.split('.').slice(0, -1) ?? []).map(plain).filter((part) => part.length > 3);
  const owners = new Map<string, string>();
  let unnamed = 0;
  for (const { owner } of requests) {
    if (owners.has(owner.name)) continue;
    const name = plain(owner.name);
    // An owner nobody knows is called by its address, which often holds the name of the site, as a sister company does.
    const telling = owner.via === 'unknown' || own.some((part) => name.includes(part) || part.includes(name));
    const hide = !named && owner.via !== 'same-site' && telling;
    owners.set(owner.name, hide ? `Service ${++unnamed}` : owner.name);
  }
  return {
    site: named ? (main?.host ?? null) : null,
    findings: verdict(findings.filter(({ rule }) => IN_PUBLIC[rule])).map((finding) => {
      const services = new Set(finding.requests.map((id) => byId.get(id)?.owner.name)).size;
      const text = (IN_PUBLIC[finding.rule] as Say)(finding, services);
      return { text, leak: isLeak(finding), certainty: finding.certainty };
    }),
    requests: requests.length,
    bytes: sum(requests),
    services: new Set(outside.map(({ owner }) => owner.name)).size,
    cut: status === 'partial',
    owners,
  };
}
