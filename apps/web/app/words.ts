/** Every state in words a shop owner understands. */
export const PROBLEMS: Record<string, string> = {
  'not-an-address': 'That does not look like a web address. Try something like shop.example.',
  scheme: 'Himay opens web pages only, so the address has to start with http or https.',
  credentials: 'Leave the user name and password out of the address. Himay never signs in.',
  port: 'Himay opens pages on the usual web ports only, 80 and 443.',
  private: 'That address is on a private network. Himay opens public pages only.',
  'too-many': 'That was five scans in a minute. Wait a minute and try again.',
  'one-at-a-time': 'Your last scan is still running. One at a time, please.',
  gone: 'That scan is not here. It may have been deleted, or it belongs to someone else.',
  offline: 'Himay could not be reached. Check your connection and try again.',
};

export const FAILURES: Record<string, string> = {
  'not-found': 'No site answers to that name.',
  'refused-address': 'That name leads to a private network. Himay opens public pages only.',
  'no-answer': 'The site did not answer.',
  'bad-certificate': 'The site’s security certificate is not valid, so the page was not opened.',
  'blocked-by-site': 'The site turned our browser away, so there is nothing to judge.',
  'error-page': 'The site answered with an error page, so there is nothing to judge.',
  'not-a-page': 'That address is a file, not a page.',
  internal: 'The scan broke on our side. Try again.',
};

export const LIMITS: Record<string, string> = {
  time: 'the page was still working after 25 seconds',
  bytes: 'the page went past 50 MB',
  requests: 'the page made more than 3,000 requests',
  'browser-lost': 'the page used up the browser’s memory',
};

/** What a value looked like, for someone who has never seen a query string. */
export const VALUES: Record<string, string> = {
  empty: 'nothing',
  number: 'a number',
  word: 'a word',
  text: 'text',
  url: 'a web address',
  email: 'an email address',
  phone: 'a phone number',
  id: 'an identifier',
  token: 'a secret token',
  hash: 'a scrambled value',
  json: 'packed data',
};
export const PLACES: Record<string, string> = {
  query: 'in the address',
  path: 'in the address',
  body: 'in the message',
};
export const KNOWN: Record<string, string> = {
  'dns-alias': 'its DNS record points there',
  'third-party-web': 'public list of services',
  unknown: 'owner not known',
};

export const count = (many: number, one: string, more = `${one}s`): string =>
  `${many.toLocaleString('en')} ${many === 1 ? one : more}`;
