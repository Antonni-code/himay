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
 * it starts with a digit or a bracket, and a user name can hide it. Whole pages stop here too, for a look at where
 * their name leads. Everything else passes untouched, or it would make the site look slow. WebSockets never stop.
 */
export const LOOK_AT = [
  ...[...'0123456789[', '*@', ...PRIVATE].flatMap((start) =>
    ['http', 'https'].map((scheme) => ({ urlPattern: `${scheme}://${start}*` })),
  ),
  { urlPattern: '*', resourceType: 'Document' },
];
export function mayOpen(url: string): boolean {
  const { hostname, username, password } = new URL(url);
  const host = hostname.replace(/\.$/, '');
  if (username || password || !isName(host)) return false;
  return !PRIVATE.some((name) => host === name || host.endsWith(name.replace(/^\*/, '')));
}
/** Every name ends with a letter. An address in numbers never does. */
export const isName = (host: string): boolean => /[a-z]\.?$/.test(host);

/** The free plan gives ten browser minutes a day, one new browser every 20 seconds and three at a time. */
export const DAY_S = 600;
/** What one visitor may use of it, and what a turn costs them at least. Three can still use up a day, one cannot. */
export const SHARE_S = 200;
export const LEAST_S = 5;
export const BETWEEN_MS = 21_000;
/** The longest one scan can keep a browser: 30 seconds, plus starting and closing it. */
export const SCAN_S = 35;
/** Nobody waits longer than this for a turn. */
export const PATIENCE_MS = 65_000;
export const PER_MINUTE = 5;
export const KEEP_MS = 30 * 86_400_000;
/** For reports of more than a million letters. The free plan stores 5 GB, and a page can be built to fill it. */
export const KEEP_LONG_MS = 3 * 86_400_000;
