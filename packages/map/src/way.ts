import { isWhole, type Phase } from './types.ts';

/** Threads that leave before most of the yarn is gone. */
const MOST = 32;
/** Seconds of waiting for a page, and how much of the yarn has run off by the end of them. */
const PATIENCE = 3;
const RUNS_OFF = 0.62;
const LIES = 1.7;
/** The ball rolls and is nudged on now and then: seconds from one nudge to the next, and how much slower it gets in between. */
const NUDGE = 1.7;
const SLOWER = 0.5;
/** How firmly the yarn is drawn to where it should be, and wound up again. */
const FIRM = 34;
const BACK = 130;
/** The most of it that a second lays down. A ball rolls, nobody throws it. */
const FAST = 0.95;
/** Seconds in which the end swings from the address field into its place. */
const SWINGS = 0.95;

/** The time for the ball: it goes slower and faster, and never stops. */
const rolls = (waited: number): number => {
  const turn = (Math.PI * 2) / NUDGE;
  return waited - (SLOWER / turn) * Math.sin(waited * turn);
};

/** How much of the yarn has been drawn off the ball, and whether its end is still held at the address field. */
export function createWay() {
  /** `out` is 0 with all of it on the ball and 1 with all of it on the table. */
  let [out, speed, waited] = [0, 0, 0];
  let held = 1;
  /** Without motion nobody sees the first of it come off, so some of it lies there from the start. */
  let calm = false;

  return {
    reset() {
      waited = 0;
    },
    /** The whole yarn is longer or shorter than it was, and just as much of it is out. */
    keep(share: number) {
      out = Math.min(1, out * share);
    },
    now: () => ({ out, hung: held * held * (3 - 2 * held) }),
    still(on: boolean) {
      calm = on;
    },
    /** How much of the yarn is out, from 0 to 1, when so many of all threads have left. */
    share(gone: number, all: number, phase: Phase): number {
      if (isWhole(phase)) return 0;
      const ran = 1 - RUNS_OFF * (1 - Math.exp(-rolls(calm ? Math.max(LIES, waited) : waited) / PATIENCE));
      // Nobody knows how many are to come while the page loads. Once we do, the last one takes the last of the yarn.
      const last = phase === 'scanning' ? 0 : Math.exp(-Math.max(1, all) / MOST);
      return 1 - (ran * (Math.exp(-gone / MOST) - last)) / (1 - last);
    },
    /** Draws the yarn out up to a share of it, or winds it up. True while it is on its way. */
    go(goal: number, phase: Phase, seconds: number | null): boolean {
      const whole = isWhole(phase);
      if (phase === 'scanning') waited += seconds ?? 0;
      if (seconds === null) {
        [out, speed, held] = [goal, 0, whole ? 1 : 0];
        return false;
      }
      if (!whole || out < 0.02) held = Math.max(0, Math.min(1, held + ((whole ? 1 : -1) * seconds) / SWINGS));
      const firm = goal < out ? BACK : FIRM;
      // It hardly rolls before its yarn lies on the table.
      const fast = FAST * (0.1 + 0.9 * (1 - held) ** 2);
      const steps = Math.ceil(seconds / 0.012);
      for (let n = 0; n < steps; n++) {
        const h = seconds / steps;
        speed = Math.min(fast, speed + (firm * (goal - out) - 2 * Math.sqrt(firm) * speed) * h);
        out = Math.max(0, out + speed * h);
      }
      if (Math.abs(goal - out) + Math.abs(speed) < 0.0004) [out, speed] = [goal, 0];
      return out !== goal || held !== (whole ? 1 : 0);
    },
  };
}
