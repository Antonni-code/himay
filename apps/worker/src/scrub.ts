import { kindOf } from './mask.ts';
import { findKeys } from './secrets.ts';

const PRIVATE = new Set(['email', 'phone', 'token', 'hash', 'id']);
/** Shorter values would also be found inside ordinary words. */
const LEAST = 6;

/**
 * The second lock. Masking decides place by place; this remembers the raw values that must not appear and removes
 * them from anything about to be stored, so a place we forgot does not become a leak.
 */
export function createScrubber() {
  const values = new Set<string>();
  /** By their first letters, longest first. One walk over the text finds them all, however many a page makes up. */
  const byStart = new Map<string, string[]>();
  const add = (found: string[]) => {
    for (const value of found) {
      if (value.length < LEAST || values.size >= 5000 || values.has(value)) continue;
      values.add(value);
      const written = JSON.stringify(value).slice(1, -1);
      const start = written.slice(0, LEAST);
      const alike = [...(byStart.get(start) ?? []), written];
      byStart.set(
        start,
        alike.sort((a, b) => b.length - a.length),
      );
    }
  };
  return {
    add,
    learn(raw: string, body: string | undefined) {
      add(findKeys(`${raw.slice(0, 20_000)} ${body ?? ''}`).map((key) => key.value));
      const params = [...(URL.parse(raw)?.searchParams.values() ?? [])];
      add(params.slice(0, 200).filter((value) => value.length <= 2000 && PRIVATE.has(kindOf(value))));
    },
    scrub<T>(value: T): T {
      const text = JSON.stringify(value);
      let kept = '';
      let from = 0;
      for (let at = 0; at + LEAST <= text.length; at++) {
        const found = byStart.get(text.slice(at, at + LEAST))?.find((one) => text.startsWith(one, at));
        if (!found) continue;
        kept += `${text.slice(from, at)}{masked}`;
        from = at + found.length;
        at = from - 1;
      }
      return JSON.parse(kept + text.slice(from)) as T;
    },
  };
}
