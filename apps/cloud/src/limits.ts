const LETTERS = [...'abcdefghijklmnopqrstuvwxyz'];
const PRIVATE = ['localhost', '*.localhost', '*.local', '*.internal', '*.lan', '*.home.arpa'];

/**
 * What Cloudflare refuses for us, outside the browser. Himay online opens names only: every name ends with a letter,
 * and an address in numbers never does, however it is spelled. Private names are then taken out. Having a list of
 * allowed names also turns off WebRTC around Cloudflare's proxy.
 */
export const GUARDRAILS = {
  allowedDomains: LETTERS.map((letter) => `*${letter}`),
  deniedDomains: PRIVATE,
};

/**
 * The same rule once more, inside the browser, redirects included. Chromium spells every address in numbers so that
 * it starts with a digit or a bracket, so only few other requests stop here for a look. WebSockets do not.
 */
export const LOOK_AT = [...'0123456789[', ...PRIVATE].flatMap((start) =>
  ['http', 'https'].map((scheme) => ({ urlPattern: `${scheme}://${start}*` })),
);
export function mayOpen(url: string): boolean {
  const host = new URL(url).hostname.replace(/\.$/, '');
  return isName(host) && !PRIVATE.some((name) => host === name || host.endsWith(name.replace(/^\*/, '')));
}
/** Every name ends with a letter. An address in numbers never does. */
export const isName = (host: string): boolean => /[a-z]\.?$/.test(host);

/** The free plan gives ten browser minutes a day, one new browser every 20 seconds and three at a time. */
export const DAY_S = 600;
export const BETWEEN_MS = 21_000;
/** The longest one scan can keep a browser: 30 seconds, plus starting and closing it. */
export const SCAN_S = 35;
/** Nobody waits longer than this for a turn. */
export const PATIENCE_MS = 65_000;
export const PER_MINUTE = 5;
export const KEEP_MS = 30 * 86_400_000;
