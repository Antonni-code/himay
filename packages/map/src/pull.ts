import type { Mark } from './types.ts';

/** Threads a second when few are waiting: slow enough to see each one go to its owner. */
const CALM = 8;
/** Seconds in which most of a crowd is out, so the map is never far behind the page. */
const CATCH = 1.2;

/**
 * Pages ask for things in bursts, but a hand pulls one thread at a time. While a ball is taken apart this says up to
 * which moment of the load its threads are out. After that it is simply the moment someone looks at.
 */
export function createPull() {
  let apart = true;
  let reach = Number.NEGATIVE_INFINITY;
  let [due, left] = [0, 0];

  return {
    /** A whole ball again, and nothing is out. */
    whole() {
      apart = false;
      reach = Number.NEGATIVE_INFINITY;
      [due, left] = [1, 0];
    },
    /** True while threads wait for their turn. */
    busy: () => left > 0,
    reach: () => reach,
    /** `seconds` is null when nothing may travel. `more` says that further threads are still to come. */
    step(marks: Mark[], time: number, seconds: number | null, more: boolean): number {
      left = 0;
      if (apart || seconds === null) {
        reach = time;
        return reach;
      }
      reach = Math.min(reach, time);
      const waiting = marks.flatMap(({ start }) => (start > reach && start <= time ? [start] : []));
      waiting.sort((a, b) => a - b);
      due += seconds * Math.max(CALM, waiting.length / CATCH);
      const go = Math.min(waiting.length, Math.floor(due));
      if (go) reach = waiting[go - 1] as number;
      left = waiting.length - go;
      due = left ? due - go : 1;
      if (!left && !more) {
        apart = true;
        reach = time;
      }
      return reach;
    },
  };
}
