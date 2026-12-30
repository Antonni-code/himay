import { chance } from './types.ts';
import { soft } from './vector.ts';

/**
 * How the yarn lies on the table: half as wide and as high as it gets, how far in it begins, how often it goes round, and how
 * many of these turns lie apart from each other. While it still makes room for one more, that one goes round the ball.
 */
export type Coil = { x: number; y: number; inner: number; turns: number; open: number };

export const TURN = Math.PI * 2;
/** Where the yarn comes down from the ball: below it, a little to the left. From there it goes round with the clock. */
export const BEGIN = 1.95;
/** A hand does not lay a spiral. Every loop lies a little beside the one before, closer here and wider there. */
const SWAY = 0.1;
const sway = (v: number): number => 0.62 * Math.sin(v * 0.86 + 0.9) + 0.38 * Math.sin(v * 2.1 + 2.4);

/** The place on the table, seen from the middle of the ball, where the yarn lies after going round by an angle. */
export function lies({ x, y, inner, turns, open }: Coil, w: number): [number, number] {
  // Counted from its free end: that comes down first, and stays where it is however much follows.
  const v = turns * TURN - w;
  const share = Math.min(1, v / (open * TURN));
  const far = 1 - (1 - inner) * Math.max(0, share) ** 1.2 + SWAY * soft(0, 0.3, 1 - share) * sway(v);
  return [Math.cos(BEGIN + w) * far * x, Math.sin(BEGIN + w) * far * y];
}

/** Part of the way from one coil to another. The other one itself once nobody could tell them apart. */
export function nearer(a: Coil, b: Coil, share: number): Coil {
  if (a === b || Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.open - b.open) * 9 < 0.3) return b;
  const mix = (name: keyof Coil) => a[name] + (b[name] - a[name]) * share;
  return { x: mix('x'), y: mix('y'), inner: mix('inner'), turns: b.turns, open: mix('open') };
}

/** Steps a turn is measured in. */
const FINE = 48;

/** How long the yarn is that lies like that. */
export function lengthOf(coil: Coil): number {
  const count = Math.ceil(coil.turns * FINE);
  let far = 0;
  let [px, py] = lies(coil, 0);
  for (let i = 1; i <= count; i++) {
    const [x, y] = lies(coil, (i * coil.turns * TURN) / count);
    far += Math.hypot(x - px, y - py);
    [px, py] = [x, y];
  }
  return far;
}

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
