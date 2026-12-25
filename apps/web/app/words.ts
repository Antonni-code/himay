export { FAILURES, LIMITS, PROBLEMS } from '@himay/schema/states';

/** What a value looked like, for someone who has never seen a query string. */
export const VALUES: Record<string, string> = {
  empty: 'nothing',
  number: 'a number',
  word: 'a word',
  text: 'text',
  url: 'a web address',
  email: 'an email address',
  phone: 'a phone number',
  id: 'a number or code for someone',
  token: 'a long secret-looking value',
  hash: 'a scrambled value',
  json: 'packed data',
};
export const PLACES: Record<string, string> = {
  query: 'in the address',
  path: 'in the address',
  body: 'in the message',
};
export const KNOWN: Record<string, string> = {
  'dns-alias': 'its name leads there',
  'third-party-web': 'public list of services',
  unknown: 'owner not known',
};
/** What people agree to and what is kept, in one place for the code and for Himay online. */
export const CODE = 'https://github.com/Antonni-code/himay';
export const RULES = `${CODE}/blob/main/DISCLAIMER.md`;
