import { chance } from './types.ts';

/** How the yarn lies on the table: half as wide and as high as it gets, how far in it ends, and how often it goes round. */
export type Coil = { x: number; y: number; inner: number; turns: number };

export const TURN = Math.PI * 2;
/** Where the free end lies: below the ball, a little to the left. From there the yarn goes round against the clock. */
export const BEGIN = 1.95;
/** A hand does not lay a perfect spiral. */
const sway = (c: number): number =>
  0.5 * Math.sin(c * 0.83) + 0.3 * Math.sin(c * 1.71) + 0.2 * Math.sin(c * 2.9);

/** The place on the table, seen from the middle of the ball, where the yarn lies after going round by an angle. */
export function lies({ x, y, inner, turns }: Coil, c: number): [number, number] {
  const pitch = (1 - inner) / turns;
  const far = 1 - pitch * (c / TURN - 0.34 * sway(c));
  return [Math.cos(BEGIN - c) * far * x, Math.sin(BEGIN - c) * far * y];
}

/** Part of the way from one coil to another. The other one itself once nobody could tell them apart. */
export function nearer(a: Coil, b: Coil, share: number): Coil {
  if (a === b || Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.turns - b.turns) * 9 < 0.3) return b;
  const mix = (name: keyof Coil) => a[name] + (b[name] - a[name]) * share;
  return { x: mix('x'), y: mix('y'), inner: mix('inner'), turns: mix('turns') };
}

/** Steps a turn is measured in. */
const FINE = 48;

/** Turns lengths of yarn into angles and back. */
export function ruler(coil: Coil) {
  const count = Math.ceil(coil.turns * FINE);
  const step = (coil.turns * TURN) / count;
  const far = new Float64Array(count + 1);
  let [px, py] = lies(coil, 0);
  for (let i = 1; i <= count; i++) {
    const [x, y] = lies(coil, i * step);
    far[i] = (far[i - 1] as number) + Math.hypot(x - px, y - py);
    [px, py] = [x, y];
  }
  return {
    whole: far[count] as number,
    /** How much yarn lies up to an angle. */
    of(c: number): number {
      const at = Math.max(0, Math.min(count - 1e-6, c / step));
      const i = Math.floor(at);
      return (far[i] as number) + ((far[i + 1] as number) - (far[i] as number)) * (at - i);
    },
    /** The angle after so much yarn. */
    at(length: number): number {
      let [low, high] = [0, count];
      while (high - low > 1) {
        const middle = (low + high) >> 1;
        if ((far[middle] as number) <= length) low = middle;
        else high = middle;
      }
      const [a, b] = [far[low] as number, far[high] as number];
      return (low + Math.max(0, Math.min(1, (length - a) / (b - a || 1)))) * step;
    },
  };
}
export type Ruler = ReturnType<typeof ruler>;

/**
 * Where drops hang along the yarn, in the order given. The first one closes the free end, the others keep their distance,
 * never quite the same one. Says how much larger or smaller they are for the room there is, and how far along each one is, from 0 to 1.
 */
export function string(names: string[], sizes: number[], length: number): { fit: number; along: number[] } {
  const all = sizes.reduce((sum, r) => sum + r * 2, 0);
  // Few drops are larger, so that a small page is as easy to read and to touch as a busy one.
  const roomy = Math.max(1, Math.min(1.45, (length * 0.34) / (all || 1)));
  const fit = Math.min(roomy, (length * 0.8) / (all || 1));
  const gaps = names.map((name, at) => (at ? 0.55 + chance(name, 7) * 0.9 : 0));
  const wide = gaps.reduce((sum, gap) => sum + gap, 0) + 0.5;
  const free = length - all * fit + (sizes[0] ?? 0) * fit;
  let at = -(sizes[0] ?? 0) * fit * 0.4;
  const along = sizes.map((r, i) => {
    at += ((gaps[i] as number) / wide) * free + r * fit;
    const here = at;
    at += r * fit;
    return Math.max(0, Math.min(1, here / length));
  });
  return { fit, along };
}
