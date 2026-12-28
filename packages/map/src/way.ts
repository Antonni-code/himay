import { isWhole, type Phase } from './types.ts';

/** Threads that leave before most of the yarn is gone. */
const MOST = 32;
/** Seconds of waiting for a page, and how much of the yarn has run off by the end of them. */
const PATIENCE = 3.2;
const RUNS_OFF = 0.6;
/** Radians a second at most that the yarn is laid, and that it is wound up again. */
const QUICK = 9;
const BACK = 26;
/** Seconds in which the loose end is drawn in, before the ball comes apart. */
const DRAWN = 0.75;

/** How far the yarn of the ball is laid out on the table, and how far its end is drawn in. */
export function createWay() {
  let [head, waited] = [0, 0];
  /** 1 while the end is out of sight, 0 once it lies on the table. `pulled` is by how much it came in just now. */
  let [end, loose, pulled] = [1, 1, 0];

  return {
    reset() {
      waited = 0;
    },
    now: () => ({ head, loose, pulled }),
    /** How much of the yarn is out, from 0 to 1, when so many of all threads have left. */
    share(gone: number, all: number, phase: Phase): number {
      if (isWhole(phase)) return 0;
      const ran = 1 - RUNS_OFF * (1 - Math.exp(-waited / PATIENCE));
      // Nobody knows how many are to come while the page loads. Once we do, the last one takes the last of the yarn.
      const last = phase === 'scanning' ? 0 : Math.exp(-Math.max(1, all) / MOST);
      return 1 - (ran * (Math.exp(-gone / MOST) - last)) / (1 - last);
    },
    /** Lays the yarn up to an angle, or winds it up. True while it is on its way. */
    go(goal: number, phase: Phase, seconds: number | null): boolean {
      const before = loose;
      const out = isWhole(phase);
      if (phase === 'scanning') waited += seconds ?? 0;
      if (seconds === null) [head, end] = [goal, out ? 1 : 0];
      else {
        if (!out || head < 0.4) end = Math.max(0, Math.min(1, end + ((out ? 1 : -1) * seconds) / DRAWN));
        const gap = goal - head;
        const most = gap < 0 ? BACK : QUICK * Math.max(0, 1 - end * 2.5);
        const speed = Math.min(most, Math.max(1, Math.abs(gap) * (gap < 0 ? 7 : 2.2)));
        head += Math.sign(gap) * Math.min(Math.abs(gap), speed * seconds);
      }
      // Slow, quick, slow: like a hand that pulls.
      loose = end * end * (3 - 2 * end);
      pulled = seconds === null ? 0 : before - loose;
      return head !== goal || end !== (out ? 1 : 0);
    },
  };
}
