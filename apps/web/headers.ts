/** `inline` says which scripts inside a page may run. Next writes a few of its own into every page. */
export const policy = (inline: string): string =>
  `default-src 'self'; script-src 'self' ${inline}; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src blob:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'`;

/** Sent with every screen, by our own server and by Cloudflare alike. */
export const HEADERS = {
  'content-security-policy': policy("'unsafe-inline'"),
  'cross-origin-opener-policy': 'same-origin',
  'permissions-policy': 'camera=(), geolocation=(), microphone=()',
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
};
