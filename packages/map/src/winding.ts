import type { Phase } from './types.ts';

/** Seconds the untouched ball turns by itself. After that it waits for a hand. */
const AWAKE = 7;

/** The end of the yarn runs a little when somebody arrives or tugs at it. Taking the ball apart is not its business. */
export function createWinding() {
  let awake = AWAKE;
  let [speed, tug] = [0, 0];
  return {
    /** Somebody pulls. */
    pull(push: number) {
      awake = Math.max(awake, 1.5);
      tug = Math.min(5, tug + push);
    },
    /** By what angle the end runs in this frame. Zero once it lies still. Not every computer can turn it `alone`. */
    step(phase: Phase, seconds: number, alone: boolean): number {
      awake = Math.max(0, awake - seconds);
      tug *= Math.exp(-seconds * 1.7);
      if (tug < 0.03 || phase !== 'empty') tug = 0;
      const goal = phase === 'empty' ? tug + (alone ? 0.22 * Math.min(1, awake / 2) : 0) : 0;
      speed += (goal - speed) * (1 - Math.exp(-seconds * (goal > speed ? 5 : 3.4)));
      if (speed < 0.03 && goal === 0) speed = 0;
      return speed * seconds;
    },
  };
}

export type Winding = ReturnType<typeof createWinding>;
