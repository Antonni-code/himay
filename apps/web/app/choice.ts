import type { Item, Lens, Mark } from '@himay/map';
import { dyes } from '@himay/map/dye';
import type { Finding } from '@himay/schema';

export type Choice = {
  lens: Lens;
  /** The company that is looked at closely. */
  owner: string | null;
  /** Fingerprint of the finding that is open. */
  finding: string | null;
  selected: string | null;
  share: boolean;
};
export const NOTHING: Choice = { lens: null, owner: null, finding: null, selected: null, share: false };

export type Owner = {
  name: string;
  self: boolean;
  /** Which colour its yarn has. The site itself has raw wool: null. */
  dye: number | null;
  items: Item[];
  bytes: number;
  leak: boolean;
};

/** Heaviest first. */
export function ownersOf(items: Item[]): Owner[] {
  const owners = new Map<string, Owner>();
  const dyed = dyes(items);
  for (const item of items) {
    const owner = owners.get(item.owner) ?? {
      name: item.owner,
      self: item.self,
      dye: dyed.get(item.owner) ?? null,
      items: [],
      bytes: 0,
      leak: false,
    };
    owner.items.push(item);
    owner.bytes += item.bytes;
    owner.leak ||= item.leak === 'confirmed';
    owners.set(item.owner, owner);
  }
  return [...owners.values()].sort((a, b) => b.bytes - a.bytes || b.items.length - a.items.length);
}

/** Who asked for a request, and who asked for that, up to the page itself. */
export function chainOf(items: Map<string, Item>, id: string): Item[] {
  const chain: Item[] = [];
  const seen = new Set([id]);
  for (let at = items.get(id)?.initiator; at && !seen.has(at); at = items.get(at)?.initiator) {
    seen.add(at);
    const item = items.get(at);
    if (item) chain.push(item);
  }
  return chain;
}

export const markOf = (marks: Mark[], id: string | null): Mark | undefined =>
  id === null ? undefined : marks.find((mark) => mark.id === id || mark.members.includes(id));

/** Whose ball lies in front: the one somebody opened, or the only one that a finding is about. */
export function frontOf(choice: Choice, items: Map<string, Item>, finding?: Finding): string | null {
  if (choice.owner || !finding) return choice.owner;
  const found = new Set(finding.requests.map((id) => items.get(id)?.owner));
  const [only] = found;
  return found.size === 1 && only && !items.get(finding.requests[0] ?? '')?.self ? only : null;
}

/** The marks a choice brings forward. Null when nothing is singled out. */
export function hotOf(
  choice: Choice,
  items: Map<string, Item>,
  marks: Mark[],
  finding?: Finding,
): Set<string> | null {
  const pick = (test: (item: Item) => boolean): Set<string> => {
    const ids = new Set([...items.values()].filter(test).map(({ id }) => id));
    return new Set(marks.filter(({ members }) => members.some((id) => ids.has(id))).map(({ id }) => id));
  };
  if (choice.selected?.startsWith('rest:')) return new Set([choice.selected]);
  if (choice.selected) {
    const chain = new Set([choice.selected, ...chainOf(items, choice.selected).map(({ id }) => id)]);
    return pick(({ id }) => chain.has(id));
  }
  if (finding) {
    const about = new Set(finding.requests);
    return pick(({ id }) => about.has(id));
  }
  if (choice.owner) return pick(({ owner }) => owner === choice.owner);
  if (choice.lens === 'slow') return pick(({ slow }) => slow);
  if (choice.lens === 'leaks') return pick(({ leak }) => leak !== null);
  return null;
}
