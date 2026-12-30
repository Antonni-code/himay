import { soft } from './vector.ts';

/** How soon the yarn parts under a pointer, sinks in under a finger, and closes again. Each is the share of a second it takes. */
const [PARTS, SINKS, CLOSES] = [9, 12, 5];

/** A finger or a pointer on the ball: it parts the windings, and a press sinks into them. Yarn is soft: it never bounces. */
export function createTouch() {
  /** In radii of the ball, from its middle. */
  let [x, y] = [0, 0];
  let [near, much, held, sunk] = [0, 0, false, 0];

  return {
    /** Where the pointer is. Returns by how much it moved over the ball, or null when it is not on it. */
    move(nx: number, ny: number): [number, number] | null {
      const before = near;
      near = 1 - soft(0.86, 1.06, Math.hypot(nx, ny));
      const by: [number, number] = [nx - x, ny - y];
      if (near || much < 0.01) [x, y] = [nx, ny];
      return near && before ? by : null;
    },
    leave() {
      near = 0;
      held = false;
    },
    /** True when the ball was there to be pressed. */
    press(nx: number, ny: number): boolean {
      if (Math.hypot(nx, ny) > 1) return false;
      [x, y, near, held] = [nx, ny, 1, true];
      return true;
    },
    letGo() {
      held = false;
    },
    /** Whether there is a pointer on the ball. */
    on: () => near > 0,
    /** The place of the finger and how deep it goes. */
    now: () => ({ x, y, much: much * 0.62 + sunk * 0.5 }),
    /** False once nothing moves. `still` for people who asked for less motion. */
    step(seconds: number, still: boolean): boolean {
      const goal = held ? 1 : 0;
      if (still) {
        [much, sunk] = [near, 0];
        return false;
      }
      much += (near - much) * (1 - Math.exp(-seconds * PARTS));
      sunk += (goal - sunk) * (1 - Math.exp(-seconds * (held ? SINKS : CLOSES)));
      if (Math.abs(near - much) < 0.004) much = near;
      if (Math.abs(goal - sunk) < 0.004) sunk = goal;
      return much !== near || sunk !== goal;
    },
  };
}
