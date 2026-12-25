import { connect, type Options } from './connect.ts';
import { keyFor } from './keys.ts';

export { type Client, clean, HimayError, isId, jsonForScreens, judged, plain } from './connect.ts';
export { keyFile, keyFor } from './keys.ts';

/** For programs on a person's computer: the key is kept in a file of theirs. */
export const createClient = (options: Partial<Options> = {}) =>
  connect({ server: process.env.HIMAY_URL ?? 'http://localhost:3000', key: keyFor, ...options });
