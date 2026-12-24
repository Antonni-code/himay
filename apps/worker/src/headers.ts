import { maskText } from './mask.ts';

/** Only headers a rule needs. Everything else, Set-Cookie and custom ones first, is never looked at twice. */
const KEEP = new Set([
  'access-control-allow-origin',
  'age',
  'cache-control',
  'content-encoding',
  'content-security-policy',
  'content-security-policy-report-only',
  'content-type',
  'cross-origin-opener-policy',
  'expires',
  'link',
  'permissions-policy',
  'referrer-policy',
  'server',
  'strict-transport-security',
  'timing-allow-origin',
  'vary',
  'x-content-type-options',
  'x-frame-options',
]);

export function keepHeaders(raw: Record<string, string>): Record<string, string> {
  const kept: Record<string, string> = {};
  for (const [name, value] of Object.entries(raw)) {
    const key = name.toLowerCase();
    if (KEEP.has(key))
      kept[key] =
        key === 'expires' || key === 'age'
          ? value.slice(0, 40)
          : maskText(value.replace(/'nonce-[^']+'/g, "'nonce-…'"), 600);
  }
  return kept;
}
