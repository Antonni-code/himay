import type { LiveEvent } from '@himay/schema';
import type { Target } from '../../egress/src/resolve.ts';
import type { EgressResult, Gate } from '../../worker/src/egress.ts';
import { isName } from './limits.ts';

/** The free plan allows 50 calls to the outside for one scan. A few are kept for the browser and for whole pages. */
const CALLS = 42;
const FOR_PAGES = 14;

export type Ledger = Gate & {
  hear: (event: LiveEvent) => void;
  /** Asked before a whole page opens: does its name lead somewhere public? The page itself must have an answer. */
  leadsOut: (host: string, isMain: boolean) => Promise<boolean>;
};
type Contact = EgressResult['contacts'][number];

/**
 * Cloudflare's browser has a way out of its own, so nothing of ours counts at the door. This writes down who was
 * contacted from what the browser reports, and looks up each name for its alias and for private addresses.
 */
export function createLedger(look: (host: string, both?: boolean) => Promise<Target>): Ledger {
  const contacts = new Map<string, Contact>();
  const byRequest = new Map<string, Contact>();
  const silent = new Set<Contact>();
  const looking = new Set<Promise<void>>();
  const pages = new Map<string, Promise<boolean | null>>();
  let left = CALLS;

  const meet = (host: string, port: number, refused: string | null = null): Contact => {
    const known = contacts.get(host);
    if (known) return known;
    // Only an ending is heard here, so a host counts as answering until a request to it ends without a status.
    const contact: Contact = { host, port, alias: null, bytes: 0, refused, answered: true };
    silent.add(contact);
    contacts.set(host, contact);
    if (!isName(host)) contact.refused = 'names-only';
    else if (!refused && left > FOR_PAGES) {
      left--;
      const task = look(host)
        .then((target) => {
          if ('refused' in target) contact.refused = target.refused;
          else contact.alias = target.alias;
        })
        // Without an answer the report says nothing about this name. It never guesses.
        .catch(() => {})
        .finally(() => looking.delete(task));
      looking.add(task);
    }
    return contact;
  };

  /** Yes, no, or null when nobody can tell. */
  const judge = async (host: string): Promise<boolean | null> => {
    if (left < 2) return null;
    left -= 2;
    const target = await look(host, true).catch(() => null);
    if (target && 'refused' in target) meet(host, 443, target.refused).refused = target.refused;
    return target && !('refused' in target);
  };

  return {
    async leadsOut(host, isMain) {
      const answer = pages.get(host) ?? judge(host);
      pages.set(host, answer);
      return (await answer) ?? !isMain;
    },
    hear(event) {
      if (event.type === 'request') {
        const { id, host, url } = event.request;
        if (contacts.size < 2000 || contacts.has(host))
          byRequest.set(id, meet(host, /^(?:http|ws):/.test(url) ? 80 : 443));
      } else if (event.type === 'end') {
        const contact = byRequest.get(event.id);
        if (!contact) return;
        contact.bytes += event.bytes;
        if (event.status !== null) silent.delete(contact);
        contact.answered = event.status !== null || !silent.has(contact);
      }
    },
    overLimit: async () => false,
    async close() {
      await Promise.race([Promise.all(looking), new Promise((done) => setTimeout(done, 1500))]);
      const list = [...contacts.values()];
      return { bytes: list.reduce((sum, { bytes }) => sum + bytes, 0), overLimit: false, contacts: list };
    },
  };
}
