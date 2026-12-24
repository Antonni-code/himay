import type { FailureReason, Report } from '@himay/schema';
import { SCHEMA } from '@himay/schema';
import { maskUrl } from './mask.ts';

export type Job = { id: string; url: string };

/** The report of a scan that never got as far as a page. */
export const failed = ({ id, url }: Job, failure: FailureReason): Report => ({
  schema: SCHEMA,
  id,
  url: maskUrl(url),
  finalUrl: null,
  scannedAt: new Date().toISOString(),
  status: 'failed',
  limits: [],
  failure,
  conditions: {
    lab: true,
    browser: 'none',
    viewport: [0, 0],
    country: null,
    consent: 'none given',
    http3: false,
    serviceWorkers: 'blocked',
    durationMs: 0,
  },
  vitals: null,
  requests: [],
  facts: [],
  cookies: [],
  storage: [],
  consoleErrors: [],
  contacts: [],
  pictures: [],
  findings: [],
});
