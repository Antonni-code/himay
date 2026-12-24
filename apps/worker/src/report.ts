import { findingsIn, type Recording } from '@himay/rules';
import {
  type Contact,
  type Cookie,
  type FailureReason,
  type Limit,
  type Picture,
  Report,
  SCHEMA,
  type StorageItem,
  type Vitals,
} from '@himay/schema';
import type { EgressResult } from './egress.ts';
import { ownerOf } from './owner.ts';
import type { Recorder } from './recorder.ts';

type Parts = {
  id: string;
  url: string;
  scannedAt: string;
  durationMs: number;
  browser: string;
  viewport: [number, number];
  recorder: Recorder;
  egress: EgressResult | null;
  limits: Limit[];
  failure: FailureReason | null;
  vitals: Vitals | null;
  storage: StorageItem[];
  pictures: Picture[];
  cookies: Cookie[];
};

/** Joins what the browser said with what the network saw, removes leftovers and checks the shape. */
export function assemble(parts: Parts): Report {
  const { recorder, egress, limits, failure } = parts;
  const site = recorder.site();
  const byHost = new Map(egress?.contacts.map((contact) => [contact.host, contact]));
  const requests = recorder.requests.map((request) => {
    const contact = byHost.get(request.host);
    const owner = ownerOf(request.host, site, contact?.alias ?? null);
    // The proxy's own refusal page is not an answer from the site.
    return contact?.refused
      ? { ...request, owner, status: null, headers: {}, failure: `refused: ${contact.refused}` }
      : { ...request, owner };
  });
  const hosts = new Set(requests.map(({ host }) => host));
  const contacts: Contact[] = (egress?.contacts ?? []).map((contact) => ({
    ...contact,
    explained: hosts.has(contact.host),
  }));
  const main = recorder.state.main;
  const recording: Recording = recorder.scrub({
    schema: SCHEMA,
    id: parts.id,
    url: parts.url,
    finalUrl: main && requests.find(({ id }) => id === main.id)?.status ? main.url : null,
    scannedAt: parts.scannedAt,
    status: failure ? 'failed' : limits.length ? 'partial' : 'complete',
    limits,
    failure,
    conditions: {
      lab: true,
      browser: parts.browser,
      viewport: parts.viewport,
      country: process.env.HIMAY_COUNTRY || null,
      consent: 'none given',
      http3: requests.some(({ protocol }) => protocol === 'h3'),
      serviceWorkers: 'blocked',
      durationMs: parts.durationMs,
    },
    vitals: failure ? null : parts.vitals,
    requests,
    facts: recorder.facts,
    cookies: parts.cookies,
    storage: parts.storage,
    consoleErrors: recorder.consoleErrors,
    contacts,
    pictures: parts.pictures,
  });
  // Rules only see what is left after masking, so no finding can hold a value.
  return Report.parse({ ...recording, findings: findingsIn(recording) });
}
