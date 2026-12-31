import type { Ball } from './ball.ts';
import { smooth } from './course.ts';
import { add, blend, cross, dot, mix, norm, type V3 } from './vec.ts';
import { YARN } from './wind.ts';

/** The winding that loose yarn goes on in on its ball. */
export type Ring = {
  /** What it goes around, and where the yarn gets onto the ball, both as seen from its middle. */
  pole: V3;
  foot: V3;
  /** How much of the loose yarn lies past the foot, and how much of it has gone by there, in thicknesses. */
  past: number;
  ran: number;
};

/** How far around the ball from where the yarn lies it gets there, and how much it goes along the outline then. */
const [ASIDE, ALONG] = [0.95, 0.46];
/** How far it is drawn on the ball itself, in radians. */
const PAST = 0.45;
/** Points of the whole course. */
const FINE = 72;

/**
 * Loose yarn that lies on the table comes up the side of its ball, touches it where the outline is and goes on over the
 * front as a winding. `lies` runs from its end to the ball.
 */
export function drape(lies: V3[], { x, y, r, up }: Ball, eye: V3): { way: V3[]; ring: Ring } {
  const middle: V3 = [x, y, r + up * 1.1];
  const look = norm(add(eye, middle, -1));
  const far = (p: V3) => Math.hypot(p[0] - x, p[1] - y);
  let last = lies.findIndex((p) => far(p) < r * 1.32);
  if (last < 1) last = Math.max(1, last < 0 ? lies.length - 1 : 1);
  const table = lies.slice(0, last).map(([px, py]): V3 => [px, py, YARN]);
  const [end, before] = [table.at(-1) as V3, table.at(-2) ?? [eye[0], -999, YARN]] as [V3, V3];

  // The side of the ball that it lies on, as the eye sees it.
  const off: V3 = [end[0] - x, end[1] - y, 0];
  const to = norm(add(off, look, -dot(off, look)));
  const beside = cross(look, to);
  const turned = dot(add(end, before, -1), beside) > 0 ? 1 : -1;
  const foot = blend(to, Math.cos(ASIDE), beside, Math.sin(ASIDE) * turned);
  const edge = norm(add(to, foot, -dot(to, foot)));
  const go = blend(look, Math.sqrt(1 - ALONG * ALONG), edge, -ALONG);

  const reach = r - YARN;
  const top = add(middle, foot, reach);
  const down = add(top, go, (-(top[2] - YARN) / Math.max(0.3, go[2])) * 0.6);
  const flat = norm(add(end, before, -1));
  const near = add(end, flat, Math.hypot(...add(top, end, -1)) * 0.5);
  const fall = Array.from({ length: 9 }, (_, n): V3 => {
    const t = (n + 1) / 9;
    const u = 1 - t;
    const one = (i: 0 | 1 | 2) =>
      u * u * u * end[i] + 3 * u * u * t * near[i] + 3 * u * t * t * down[i] + t * t * t * top[i];
    return [one(0), one(1), Math.max(YARN, one(2))];
  });
  const on = Array.from({ length: 5 }, (_, n): V3 => {
    const t = ((n + 1) / 5) * PAST;
    return add(add(middle, foot, Math.cos(t) * reach), go, Math.sin(t) * reach);
  });
  const way = smooth([...table, ...fall, ...on], FINE).map(([px, py, pz]): V3 => [px, py, pz]);
  return { way, ring: { pole: cross(foot, go), foot, past: (PAST * reach) / YARN / 2, ran: 0 } };
}

/** The last part of a course, `share` of it, as if the rest had not been let out yet. */
export function part(way: V3[], share: number): V3[] {
  const last = way.length - 1;
  const from = (1 - share) * last;
  const many = Math.max(6, Math.ceil(last - from) + 1);
  return Array.from({ length: many }, (_, n) => {
    const at = from + (n / (many - 1)) * (last - from);
    const [p, q] = [way[Math.floor(at)] as V3, way[Math.min(last, Math.ceil(at))] as V3];
    return [mix(p[0], q[0], at % 1), mix(p[1], q[1], at % 1), mix(p[2], q[2], at % 1)];
  });
}

/** How long a course is. */
export const long = (way: V3[]) =>
  way.reduce((sum, p, n) => sum + (n ? Math.hypot(...add(p, way[n - 1] as V3, -1)) : 0), 0);
