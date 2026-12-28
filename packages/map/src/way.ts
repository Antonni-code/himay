import { isWhole, type Phase } from './types.ts';
import { soft } from './vector.ts';

/** Threads that leave before most of the yarn is gone. */
const MOST = 32;
/** Seconds of waiting for a page, and how much of the yarn has run off by the end of them. */
const PATIENCE = 3;
const RUNS_OFF = 0.62;
/** A hand pulls, takes hold again and pulls: seconds from one pull to the next, and how much of that it moves. */
const PULL = 1.05;
const MOVES = 0.68;
/** How firmly the yarn is drawn to where it should be, and wound up again. */
const FIRM = 34;
const BACK = 130;
/** Seconds in which the end swings from the address field into its place. */
const SWINGS = 1.1;

/** The seconds a hand has really pulled. */
const pulls = (waited: number): number => {
  const n = Math.floor(waited / PULL);
  return PULL * (n + soft(0, MOVES, waited / PULL - n));
};

/** How much of the yarn has been drawn off the ball, and whether its end is still held at the address field. */
export function createWay() {
  /** `out` is 0 with all of it on the ball and 1 with all of it on the table. */
  let [out, speed, waited] = [0, 0, 0];
  let held = 1;

  return {
    reset() {
      waited = 0;
    },
    now: () => ({ out, hung: held * held * (3 - 2 * held) }),
    /** How much of the yarn is out, from 0 to 1, when so many of all threads have left. */
    share(gone: number, all: number, phase: Phase): number {
      if (isWhole(phase)) return 0;
      const ran = 1 - RUNS_OFF * (1 - Math.exp(-pulls(waited) / PATIENCE));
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
      const steps = Math.ceil(seconds / 0.012);
      for (let n = 0; n < steps; n++) {
        const h = seconds / steps;
        speed += (firm * (goal - out) - 2 * Math.sqrt(firm) * speed) * h;
        out = Math.max(0, out + speed * h);
      }
      if (Math.abs(goal - out) + Math.abs(speed) < 0.0004) [out, speed] = [goal, 0];
      return out !== goal || held !== (whole ? 1 : 0);
    },
  };
}
