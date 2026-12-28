import type { Phase } from './types.ts';

/** Seconds the untouched ball turns by itself. After that it waits for a hand. */
const AWAKE = 7;
/** Radians of yarn a second: while a page is opened, and while its threads leave one by one. */
const OPENING = 7.5;
const LEAVING = 5;

/** The end of the yarn runs while a page is taken apart, and a little when somebody arrives or tugs at it. */
export function createWinding() {
  let awake = AWAKE;
  let [speed, tug] = [0, 0];
  return {
    /** Somebody pulls. */
    pull(push: number) {
      awake = Math.max(awake, 1.5);
      tug = Math.min(5, tug + push);
    },
    /** By what angle the end runs in this frame. Zero once it lies still, less when the ball is wound up again. */
    step(phase: Phase, leaving: boolean, back: boolean, seconds: number): number {
      awake = Math.max(0, awake - seconds);
      tug *= Math.exp(-seconds * 1.7);
      if (tug < 0.03) tug = 0;
      const idle = phase === 'empty' ? 0.22 * Math.min(1, awake / 2) : 0;
      const goal = back ? -11 : tug + (leaving ? LEAVING : phase === 'scanning' ? OPENING : idle);
      speed += (goal - speed) * (1 - Math.exp(-seconds * (Math.abs(goal) > Math.abs(speed) ? 5 : 3.4)));
      if (Math.abs(speed) < 0.03 && goal === 0) speed = 0;
      return speed * seconds;
    },
  };
}

export type Winding = ReturnType<typeof createWinding>;
