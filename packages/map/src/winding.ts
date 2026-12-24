import type { Phase } from './types.ts';

/** Seconds the untouched ball turns by itself. After that it waits for a hand. */
const AWAKE = 7;

/** The ball turns while it is taken apart, and for a moment when somebody arrives. */
export function createWinding() {
  let awake = AWAKE;
  let speed = 0;
  return {
    wake() {
      awake = Math.max(awake, 1.5);
    },
    /** How far it turns in this frame. Zero once it lies still. */
    step(phase: Phase, seconds: number): number {
      awake = Math.max(0, awake - seconds);
      const goal = phase === 'scanning' ? 0.9 : phase === 'empty' ? 0.22 * Math.min(1, awake / 2) : 0;
      speed += (goal - speed) * (1 - Math.exp(-seconds * 2.4));
      if (speed < 0.004 && goal === 0) speed = 0;
      return speed * seconds;
    },
  };
}

export type Winding = ReturnType<typeof createWinding>;
