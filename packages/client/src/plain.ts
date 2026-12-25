/**
 * Names come from strangers' pages. Control codes in them could rewrite a terminal, and invisible or
 * direction-changing characters could hide words from a person that an agent still reads.
 */
export const plain = (text: string): string =>
  text.replace(/[\p{Cc}\p{Cf}\p{DI}]/gu, (one) => (one === '\n' ? one : ''));

/** The same for every piece of text inside a value. */
export function clean<T>(value: T): T {
  if (typeof value === 'string') return plain(value) as T;
  if (Array.isArray(value)) return value.map(clean) as T;
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).map(([key, one]) => [plain(key), clean(one)])) as T;
}

/** JSON that says exactly the same and is safe to print: such characters are written as escapes. */
export const jsonForScreens = (value: unknown): string =>
  JSON.stringify(value, null, 2).replace(/[\p{Cc}\p{Cf}\p{DI}]/gu, (one) =>
    one === '\n'
      ? one
      : Array.from({ length: one.length }, (_, at) => one.charCodeAt(at))
          .map((code) => `\\u${code.toString(16).padStart(4, '0')}`)
          .join(''),
  );
