import { z } from 'zod';
import { Contact, Cookie, Fact, Picture, Request, StorageItem, Vitals } from './recording.ts';

export const SCHEMA = 'himay.report/1';

/** Why a scan ended before the page went quiet. */
export const Limit = z.enum(['time', 'bytes', 'requests', 'report-size', 'browser-lost']);

export const FailureReason = z.enum([
  'not-found',
  'refused-address',
  'no-answer',
  'bad-certificate',
  'http-only',
  'blocked-by-site',
  'error-page',
  'not-a-page',
  'internal',
]);

export const Finding = z.object({
  rule: z.string(),
  /** The same problem on the same file keeps this after a new build, so two scans can be compared. */
  fingerprint: z.string(),
  certainty: z.enum(['confirmed', 'possible']),
  impact: z.number().min(0).max(1),
  lens: z.enum(['slow', 'calls', 'leaks']),
  /** Title, detail, why, fix.summary and verify are for anyone. A test keeps technical words out of them. */
  title: z.string(),
  detail: z.string(),
  /** What it means for the owner or the visitors. Empty in reports from before 2026-12-25, like `exact`. */
  why: z.string().default(''),
  /** Every request it is about, the most telling one first. */
  requests: z.array(z.string()).min(1),
  evidence: z
    .array(
      z.object({
        request: z.string(),
        field: z.string(),
        value: z.union([z.string(), z.number(), z.boolean(), z.null()]),
      }),
    )
    .min(1)
    .max(40),
  fix: z.object({
    summary: z.string(),
    /** The same for someone who writes the code, in the words of the trade. */
    exact: z.string().default(''),
    /** What to change: a selector, a file, a header or a service. */
    target: z.string(),
    code: z.string().nullable(),
  }),
  verify: z.string(),
});

export const Report = z.object({
  schema: z.literal(SCHEMA),
  id: z.string(),
  /** Masked like every other address. */
  url: z.string(),
  finalUrl: z.string().nullable(),
  scannedAt: z.iso.datetime(),
  status: z.enum(['complete', 'partial', 'failed']),
  limits: z.array(Limit),
  failure: FailureReason.nullable(),
  conditions: z.object({
    lab: z.literal(true),
    browser: z.string(),
    viewport: z.tuple([z.number(), z.number()]),
    country: z.string().nullable(),
    /** The scanner never clicks, so nothing here had consent. */
    consent: z.literal('none given'),
    http3: z.boolean(),
    serviceWorkers: z.literal('blocked'),
    durationMs: z.number(),
  }),
  vitals: Vitals.nullable(),
  requests: z.array(Request),
  facts: z.array(Fact),
  cookies: z.array(Cookie),
  storage: z.array(StorageItem),
  consoleErrors: z.array(z.string().max(300)).max(50),
  contacts: z.array(Contact),
  pictures: z.array(Picture),
  /** Worst first. */
  findings: z.array(Finding),
});

/** Sent live while a scan runs. The report replaces them all. `sent` holds personal data only, by kind. */
export const LiveEvent = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('status'),
    status: z.enum(['queued', 'running', 'complete', 'partial', 'failed']),
  }),
  z.object({
    type: z.literal('request'),
    request: Request.pick({
      id: true,
      url: true,
      host: true,
      type: true,
      initiator: true,
      owner: true,
      timing: true,
      sent: true,
    }),
  }),
  z.object({
    type: z.literal('end'),
    id: z.string(),
    at: z.number(),
    bytes: z.number(),
    status: z.number().nullable(),
    failed: z.boolean(),
  }),
  z.object({ type: z.literal('vital'), name: z.enum(['fcp', 'load']), at: z.number() }),
]);

export type Limit = z.infer<typeof Limit>;
export type FailureReason = z.infer<typeof FailureReason>;
export type Finding = z.infer<typeof Finding>;
export type Report = z.infer<typeof Report>;
export type LiveEvent = z.infer<typeof LiveEvent>;
