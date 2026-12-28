import { soft } from './vector.ts';

/** How firmly the ball springs back after a press, and how soon it stops swinging. */
const FIRM = 340;
const CALMS = 10;
/** How hard the ball is shaken when a scan starts. */
const JOLT = 17;
/** By how much a press makes it wider. */
const GIVES = 0.05;

/** A finger or a pointer on the ball: it parts the windings, and a press squeezes the whole ball until it is let go. */
export function createTouch() {
  /** In radii of the ball, from its middle. */
  let [x, y] = [0, 0];
  let [near, much, held, squeeze, speed] = [0, 0, false, 0, 0];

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
    /** Something tugs at the whole ball, and it wobbles. */
    jolt() {
      speed += JOLT;
    },
    /** The place of the finger and how deep it goes, then how much wider the ball is. */
    now: () => ({
      x,
      y,
      much: Math.min(1.2, much * 0.62 + Math.max(0, squeeze) * 0.6),
      swell: 1 + squeeze * GIVES,
    }),
    /** False once nothing moves. `still` for people who asked for less motion. */
    step(seconds: number, still: boolean): boolean {
      const goal = held ? 1 : 0;
      if (still) {
        [much, squeeze, speed] = [near, 0, 0];
        return false;
      }
      much += (near - much) * (1 - Math.exp(-seconds * 9));
      const steps = Math.ceil(seconds / 0.008);
      for (let n = 0; n < steps; n++) {
        const h = seconds / steps;
        speed += (FIRM * (goal - squeeze) - CALMS * speed) * h;
        squeeze += speed * h;
      }
      if (Math.abs(goal - squeeze) + Math.abs(speed) * 0.05 < 0.002) [squeeze, speed] = [goal, 0];
      if (Math.abs(near - much) < 0.004) much = near;
      return much !== near || squeeze !== goal || speed !== 0;
    },
  };
}
