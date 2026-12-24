import { z } from 'zod';
import { Contact, Cookie, Fact, Request, StorageItem, Vitals } from './recording.ts';

export const SCHEMA = 'himay.report/1';

/** Why a scan ended before the page went quiet. */
export const Limit = z.enum(['time', 'bytes', 'requests', 'browser-lost']);

export const FailureReason = z.enum([
  'not-found',
  'refused-address',
  'no-answer',
  'bad-certificate',
  'blocked-by-site',
  'error-page',
  'not-a-page',
  'internal',
]);

export const Finding = z.object({
  rule: z.string(),
  fingerprint: z.string(),
  certainty: z.enum(['confirmed', 'possible']),
  impact: z.number().min(0).max(1),
  lens: z.enum(['slow', 'calls', 'leaks']),
  title: z.string(),
  detail: z.string(),
  evidence: z
    .array(
      z.object({
        request: z.string(),
        field: z.string(),
        value: z.union([z.string(), z.number(), z.boolean()]),
      }),
    )
    .min(1),
  fix: z.object({ summary: z.string(), code: z.string().nullable() }),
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
    http3: z.literal(false),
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
  /** Empty until rules land in phase 3. */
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
