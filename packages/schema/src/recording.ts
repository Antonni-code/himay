import { z } from 'zod';

/** Milliseconds since the scan's first request. */
const ms = z.number().min(0).max(120_000);
const id = z.string().regex(/^r\d+$/);

/** What a value looked like. The value itself is never recorded. */
export const Sent = z.object({
  name: z.string().max(80),
  place: z.enum(['query', 'body', 'path']),
  kind: z.enum(['empty', 'number', 'word', 'text', 'url', 'email', 'phone', 'id', 'token', 'hash', 'json']),
  length: z.number().int().min(0),
});

export const Owner = z.object({
  name: z.string(),
  /** How we know. "unknown" is an answer; a guess is not. */
  via: z.enum(['same-site', 'dns-alias', 'third-party-web', 'unknown']),
  category: z.string().optional(),
  /** The real host behind an alias, when DNS shows one. */
  alias: z.string().optional(),
});

export const Request = z.object({
  id,
  /** Masked: no query values, no fragment, no user names. */
  url: z.string().max(2100),
  host: z.string(),
  method: z.string().max(12),
  type: z.string().max(24),
  initiator: id.nullable(),
  initiatorKind: z.string().max(24),
  owner: Owner,
  priority: z.string().max(12).nullable(),
  /** The page's first paint had to wait for it. */
  renderBlocking: z.boolean(),
  status: z.number().int().nullable(),
  protocol: z.string().max(16).nullable(),
  fromCache: z.boolean(),
  redirectTo: id.nullable(),
  timing: z.object({
    asked: ms,
    sent: ms.nullable(),
    firstByte: ms.nullable(),
    end: ms.nullable(),
  }),
  bytes: z.number().int().min(0),
  decodedBytes: z.number().int().min(0),
  /** Only headers on our allow-list. */
  headers: z.record(z.string(), z.string().max(600)),
  sent: z.array(Sent).max(200),
  failure: z.string().max(120).nullable(),
});

/** Something found inside a response body, which is read in memory and dropped. */
export const Fact = z.object({
  request: id,
  kind: z.enum(['exposed-key', 'source-map', 'dev-build']),
  detail: z.string().max(80),
  line: z.number().int().nullable(),
});

export const Cookie = z.object({
  name: z.string().max(120),
  domain: z.string(),
  length: z.number().int(),
  session: z.boolean(),
  days: z.number().nullable(),
  secure: z.boolean(),
  httpOnly: z.boolean(),
  sameSite: z.string(),
  thirdParty: z.boolean(),
});

export const StorageItem = z.object({
  area: z.enum(['local', 'session']),
  name: z.string().max(120),
  length: z.number().int(),
});

/** Measured in our lab, on one load. Never call these real-visitor values. */
export const Vitals = z.object({
  ttfb: ms.nullable(),
  fcp: ms.nullable(),
  lcp: ms.nullable(),
  lcpRequest: id.nullable(),
  cls: z.number().min(0).nullable(),
  tbt: z.number().min(0).nullable(),
  domReady: ms.nullable(),
  load: ms.nullable(),
});

/** What the network saw, kept apart from what the browser told us. */
export const Contact = z.object({
  host: z.string(),
  port: z.number().int(),
  alias: z.string().nullable(),
  bytes: z.number().int(),
  refused: z.string().nullable(),
  answered: z.boolean(),
  /** False when no request in the recording explains this host. */
  explained: z.boolean(),
});

/** How a picture was used on the page, at the end of the scan. Sizes in CSS pixels. */
export const Picture = z.object({
  request: id,
  natural: z.tuple([z.number(), z.number()]),
  shown: z.tuple([z.number(), z.number()]),
  lazy: z.boolean(),
  priority: z.enum(['high', 'low', 'auto']),
  /** Part of it was on the first screen. */
  first: z.boolean(),
});

export type Picture = z.infer<typeof Picture>;
export type Sent = z.infer<typeof Sent>;
export type Owner = z.infer<typeof Owner>;
export type Request = z.infer<typeof Request>;
export type Fact = z.infer<typeof Fact>;
export type Cookie = z.infer<typeof Cookie>;
export type StorageItem = z.infer<typeof StorageItem>;
export type Vitals = z.infer<typeof Vitals>;
export type Contact = z.infer<typeof Contact>;
