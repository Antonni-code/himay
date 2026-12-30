import type { Point } from './vector.ts';

/** Places along the yarn that can swing, from its free end to the ball. */
export const SPOTS = 140;
/** Pixels a second that a pull runs along the yarn, how firmly that is drawn back to its place, and what holds it back. */
const RUNS = 1500;
const FIRM = 120;
const CALMS = 18;
/** Its fibres rub against each other. Yarn is no string: it bends, comes to rest, and never trembles. */
const RUBS = 36;
/** Pixels that it can be pushed away at most. */
const MOST = 46;

/** The yarn gives: whatever tugs at it bends it softly, and all that hangs on it goes along. */
export function createRipple() {
  const off = new Float32Array(SPOTS * 2);
  const goes = new Float32Array(SPOTS * 2);
  /** Where something draws it that does not hold it, as far from its place as that. */
  const wish = new Float32Array(SPOTS * 2);
  let asleep = true;
  let held: { at: number; x: number; y: number } | null = null;

  /** How far the yarn is from its place, so much of the way from its free end. */
  const at = (share: number): [number, number] => {
    if (asleep) return [0, 0];
    const place = Math.max(0, Math.min(SPOTS - 1.001, share * (SPOTS - 1)));
    const [i, t] = [Math.floor(place) * 2, place % 1];
    const read = (axis: number) => (off[i + axis] as number) * (1 - t) + (off[i + 2 + axis] as number) * t;
    return [read(0), read(1)];
  };
  return {
    at,
    /** Gives one place on it a push, in pixels a second. */
    push(share: number, x: number, y: number) {
      const middle = Math.round(share * (SPOTS - 1));
      for (let n = Math.max(0, middle - 2); n <= Math.min(SPOTS - 1, middle + 2); n++) {
        const much = 1 - Math.abs(n - middle) / 3;
        goes[n * 2] = (goes[n * 2] as number) + x * much;
        goes[n * 2 + 1] = (goes[n * 2 + 1] as number) + y * much;
      }
      asleep = false;
    },
    /** Something draws it: `fill` says where to. Until then nothing does. */
    lean(fill: ((wish: Float32Array) => void) | null) {
      wish.fill(0);
      fill?.(wish);
      if (asleep) asleep = !wish.some((by) => Math.abs(by) > 0.05);
    },
    /** Keeps one place so far away from where it belongs, until it is let go. */
    hold(share: number, x: number, y: number) {
      held = { at: Math.round(share * (SPOTS - 1)), x, y };
      asleep = false;
    },
    letGo() {
      held = null;
    },
    /** Puts what it does into points of the yarn, which are given with their distance from the free end. */
    bend(points: Float64Array, length: Float64Array) {
      if (asleep) return;
      const whole = length[length.length - 1] || 1;
      for (let i = 0; i < length.length; i++) {
        const [x, y] = at((length[i] as number) / whole);
        points[i * 3] = (points[i * 3] as number) + x;
        points[i * 3 + 1] = (points[i * 3 + 1] as number) + y;
      }
    },
    /** `whole` is how long the yarn is and `free` how much of it can swing. False once it is calm. */
    step(seconds: number | null, whole: number, free: number): boolean {
      if (seconds === null) {
        off.fill(0);
        goes.fill(0);
        [asleep, held] = [true, null];
      }
      if (asleep || !seconds) return false;
      const steps = Math.ceil(seconds / 0.007);
      const h = seconds / steps;
      const tight = Math.min(0.6 / h, (RUNS * SPOTS) / Math.max(1, whole)) ** 2;
      const last = Math.min(SPOTS - 1, Math.floor((SPOTS * free) / Math.max(1, whole)));
      for (let n = 0; n < steps; n++) {
        for (let i = 0; i < last * 2; i++) {
          const here = off[i] as number;
          // Its free end has nothing that holds it.
          const before = i < 2 ? here : (off[i - 2] as number);
          const pull =
            tight * (before + (off[i + 2] as number) - 2 * here) + FIRM * ((wish[i] as number) - here);
          const own = goes[i] as number;
          const rub = (i < 2 ? own : (goes[i - 2] as number)) + (goes[i + 2] as number) - 2 * own;
          goes[i] = own + (pull - CALMS * own + RUBS * rub) * h;
        }
        for (let i = 0; i < last * 2; i++)
          off[i] = Math.max(-MOST, Math.min(MOST, (off[i] as number) + (goes[i] as number) * h));
        // What is in the air or on the ball does not swing.
        off.fill(0, last * 2);
        goes.fill(0, last * 2);
        if (!held) continue;
        for (const [axis, to] of [held.x, held.y].entries()) {
          const i = Math.min(held.at, last - 1) * 2 + axis;
          off[i] = (off[i] as number) + (to - (off[i] as number)) * Math.min(1, h * 60);
          goes[i] = 0;
        }
      }
      let [far, fast, drawn] = [0, 0, 0];
      for (let i = 0; i < off.length; i++) {
        far = Math.max(far, Math.abs(off[i] as number));
        fast = Math.max(fast, Math.abs(goes[i] as number));
        drawn = Math.max(drawn, Math.abs(wish[i] as number));
      }
      if (far < 0.2 && fast < 4 && drawn < 0.05 && !held) {
        off.fill(0);
        goes.fill(0);
        asleep = true;
        return false;
      }
      // Drawn aside it can lie still too.
      return fast > 1.5 || (held !== null && fast > 0.5);
    },
    /** The light that says that all is there lifts the yarn a little as it runs out over it from the ball at `x`, `y`. */
    lift(
      place: (share: number) => Point,
      x: number,
      y: number,
      on: (far: number) => number,
      seconds: number,
    ) {
      for (let n = 0; n < SPOTS; n++) {
        const [px, py] = place(n / (SPOTS - 1));
        const far = Math.hypot(px - x, py - y) || 1;
        const much = (on(far) * 620 * seconds) / far;
        if (much * far < 0.5) continue;
        goes[n * 2] = (goes[n * 2] as number) + (px - x) * much;
        goes[n * 2 + 1] = (goes[n * 2 + 1] as number) + (py - y) * much;
        asleep = false;
      }
    },
  };
}

export type Ripple = ReturnType<typeof createRipple>;
