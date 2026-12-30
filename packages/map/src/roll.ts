import type { Leaves } from './ball.ts';
import { cross, dot, long, mix, type Point, plus, soft } from './vector.ts';

/** Radians before the end of its way in which the ball comes to its place in the middle, and its yarn off its front. */
const HOME = 1.7;
/** How far to the side the yarn comes out from under a rolling ball at least, in radii. */
const BESIDE = 0.5;
/** How far ahead of the place where its yarn meets the table it stands, in radii: that is the way the yarn needs to come down. */
const AHEAD = 0.7;
/** It never rolls further out than this, in radii of a whole ball. */
const EDGE = 1.3;

/** The place on its way where the yarn meets the table, the direction in which the ball rolls there, and how far it still has to go. */
export type Road = { x: number; y: number; heading: readonly [number, number]; left: number };
export type Stand = { x: number; y: number; leaves: Leaves; rolls: number };

/**
 * Where the ball stands. It rolls along inside the coil and lays its yarn down on the outside, like a real one that somebody
 * gave a push: what lies on the table lies still, and what moves is the ball. `held` is 1 while nobody has pushed it yet.
 */
export function stand(
  { x, y, heading, left }: Road,
  size: number,
  full: number,
  rest: Leaves,
  held: number,
): Stand {
  const rolls = soft(0, HOME, left) * (1 - held);
  const far = Math.hypot(x, y) || 1;
  const off = Math.max(0, far - size * BESIDE) * rolls;
  const ahead = size * AHEAD * rolls;
  const goes = [(x / far) * off + heading[0] * ahead, (y / far) * off + heading[1] * ahead] as const;
  // Near the edge it goes round a little sooner instead of stopping there.
  const [most, wish] = [full * EDGE - size, Math.hypot(...goes)];
  const fits = most / (most ** 4 + wish ** 4) ** 0.25;
  const [cx, cy] = [goes[0] * fits, goes[1] * fits];
  const wide = Math.max(0.2, Math.min(0.94, (far - off * fits) / size));
  // It comes off low on the side of the ball, and that turns in the direction in which it rolls.
  const low: Point = [(x / far) * wide, (y / far) * wide, -Math.sqrt(1 - wide * wide)];
  const foot = long(mix(rest.foot, low, rolls), 1);
  const way = mix(rest.on, [heading[0], heading[1], 0], rolls);
  const on = long(plus(way, foot, -dot(way, foot)), 1);
  return { x: cx, y: cy, rolls, leaves: { foot, on, pole: cross(foot, on) } };
}

/** Steps for the sum below. */
const FINE = 60;
/** How small the ball gets, and how large it is with so much of its yarn gone. A small one loses its size sooner. */
export const left = (core: number, full: number, out: number): number =>
  core + (full - core) * Math.max(0, 1 - out) ** 1.4;

/** How far the ball has turned with so much of its yarn gone, from 0 to 1: a small ball turns more often on the same way. */
export function createTurns(core: number, full: number): (out: number) => number {
  const sums = new Float64Array(FINE + 1);
  for (let n = 1; n <= FINE; n++) sums[n] = (sums[n - 1] as number) + 1 / left(core, full, (n - 0.5) / FINE);
  return (out) => {
    const at = Math.max(0, Math.min(1, out)) * FINE;
    const n = Math.min(FINE - 1, Math.floor(at));
    const [a, b] = [sums[n] as number, sums[n + 1] as number];
    return (a + (b - a) * (at - n)) / (sums[FINE] as number);
  };
}
