import { kindOf } from './mask.ts';
import { findKeys } from './secrets.ts';

const PRIVATE = new Set(['email', 'phone', 'token', 'hash', 'id']);

/**
 * The second lock. Masking decides place by place; this remembers the raw values that must not appear and removes
 * them from anything about to be stored, so a place we forgot does not become a leak.
 */
export function createScrubber() {
  const values = new Set<string>();
  const add = (found: string[]) => {
    for (const value of found) if (value.length >= 6 && values.size < 5000) values.add(value);
  };
  return {
    add,
    learn(raw: string, body: string | undefined) {
      add(findKeys(`${raw.slice(0, 20_000)} ${body ?? ''}`).map((key) => key.value));
      const params = [...(URL.parse(raw)?.searchParams.values() ?? [])];
      add(params.slice(0, 200).filter((value) => value.length <= 2000 && PRIVATE.has(kindOf(value))));
    },
    scrub<T>(value: T): T {
      let text = JSON.stringify(value);
      for (const secret of values) {
        const written = JSON.stringify(secret).slice(1, -1);
        if (text.includes(written)) text = text.replaceAll(written, '{masked}');
      }
      return JSON.parse(text) as T;
    },
  };
}
