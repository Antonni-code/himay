import { between, bow, type Curve, K, outside, type Path, PIECES, step, toward } from './bow.ts';
import { chance } from './types.ts';
import { cross, dot, long, mix, type Point, plus, size, soft } from './vector.ts';

export { type Curve, curve, K, type Path } from './bow.ts';
export type { Point };

const TURN = Math.PI * 2;

export type Core = { x: number; y: number; r: number };
/** A circle on the ball: where it begins, a quarter further, its pole, how wide it is and how far from the middle. */
export type Ring = { u: Point; q: Point; pole: Point; wide: number; off: number };

function ring(u: Point, across: Point, r: number, beside: number): Ring {
  const q = long(cross(u, across), 1);
  return { u, q, pole: cross(u, q), wide: r * Math.cos(beside), off: r * Math.sin(beside) };
}

/** A ring around the ball that begins at the given point of it. */
export function through(name: string, core: Core, at: { x: number; y: number }): Ring {
  const [x, y] = [(at.x - core.x) / core.r, (at.y - core.y) / core.r];
  const lean = chance(name, 4) * TURN;
  const u = long([x, y, Math.sqrt(Math.max(0, 1 - x * x - y * y))], 1);
  return ring(u, [Math.cos(lean), Math.sin(lean), chance(name, 5) - 0.5], core.r * 1.006, 0);
}

/** The same winding on a ball of another size, begun at another of its points. */
export function lying({ u, q, pole, wide, off }: Ring, r: number, begin: number): Ring {
  const [c, s] = [Math.cos(begin), Math.sin(begin)];
  return { u: plus(long(u, c), q, s), q: plus(long(q, c), u, -s), pole, wide: wide * r, off: off * r };
}

/** The side of a ring that a thread to `to` comes over: where it goes, and rather in front of the ball than behind it. */
export const sideOf = ({ pole }: Ring, core: Core, to: Point): 1 | -1 =>
  dot(pole, long([to[0] - core.x, to[1] - core.y, to[2]], 1)) + pole[2] < 0 ? -1 : 1;

/** How far along a ring its point nearest to a direction is. */
export const nearestOn = ({ u, q }: Ring, way: Point): number => Math.atan2(dot(q, way), dot(u, way));

const on = ({ u, q, pole, wide, off }: Ring, angle: number): Point => {
  const [a, b] = [Math.cos(angle) * wide, Math.sin(angle) * wide];
  const at = (axis: 0 | 1 | 2) => u[axis] * a + q[axis] * b + pole[axis] * off;
  return [at(0), at(1), at(2)];
};

/** Cosine and sine for every point of a ring. */
const ROUND = Array.from({ length: K }, (_, k) => {
  const angle = (1 - k / (K - 1)) * TURN;
  return [Math.cos(angle), Math.sin(angle)] as const;
});

/** A whole winding. */
export function wound(path: Path, { x, y }: Core, { u, q, pole, wide, off }: Ring): Path {
  for (let k = 0; k < K; k++) {
    const [cos, sin] = ROUND[k] as (typeof ROUND)[number];
    const [a, b] = [cos * wide, sin * wide];
    path[k * 3] = x + u[0] * a + q[0] * b + pole[0] * off;
    path[k * 3 + 1] = y + u[1] * a + q[1] * b + pole[1] * off;
    path[k * 3 + 2] = u[2] * a + q[2] * b + pole[2] * off;
  }
  return path;
}

/** What is still wound, as one point of a path. `drift` pulls its end to where the thread will stay fixed. */
function lie(
  path: Path,
  k: number,
  { u, q, pole, wide, off }: Ring,
  drift: Point,
  late: number,
  angle: number,
) {
  const [a, b, d] = [Math.cos(angle) * wide, Math.sin(angle) * wide, (late * angle) / TURN];
  const j = k * 3;
  const x = u[0] * a + q[0] * b + pole[0] * off + drift[0] * d;
  const y = u[1] * a + q[1] * b + pole[1] * off + drift[1] * d;
  const z = u[2] * a + q[2] * b + pole[2] * off + drift[2] * d;
  const r = Math.sqrt(wide * wide + off * off) / (Math.sqrt(x * x + y * y + z * z) || 1);
  path[j] = x * r;
  path[j + 1] = y * r;
  path[j + 2] = z * r;
}

// Hundreds of threads can be in the air at once, so what is worked out per point is kept here.
const air = new Float64Array((PIECES + 1) * 3);
const reach = new Float64Array(PIECES + 1);
const spot = new Float32Array(3);

/**
 * Yarn that comes off a ball. The free end is drawn to where it belongs, and the place where the thread leaves the ball
 * runs once around it. What is still wound does not move. What is loose swings over the ball in an open loop, on the side
 * of `over`, and never goes through it.
 */
export function unwind(path: Path, core: Core, one: Ring, over: 1 | -1, where: Curve, share: number): Path {
  const t = soft(0, 1, share);
  const r = Math.hypot(one.wide, one.off);
  const inside = (p: Point): Point => [p[0] - core.x, p[1] - core.y, p[2]];
  const [root, bend, to] = [inside(where.from), inside(where.bend), inside(where.to)];
  const start = on(one, 0);
  // The last bit of it ends up where the thread will stay fixed.
  const drift = plus(long(root, r), start, -1);
  const late = soft(0.25, 1, t);
  const spotAt = (angle: number): Point => {
    lie(spot, 0, one, drift, late, angle);
    return [spot[0] as number, spot[1] as number, spot[2] as number];
  };
  const leave = t * TURN;
  const foot = spotAt(leave);
  const way = long(plus(spotAt(leave - 0.05), foot, -1), 1);
  const out = soft(0, 0.6, t);
  const tip = mix(mix(start, long(start, r * 1.5), out), mix(long(start, r * 1.5), to, out), out);
  const far = size(plus(tip, foot, -1));
  const tight = t * t;
  const first = mix(plus(foot, way, far * 0.45), bend, tight);
  const second = mix(mix(foot, tip, 0.7), mix(bend, to, 0.35), tight);

  // The loop is widest while the thread leaves from the far side.
  const swing = over * r * 0.65 * (1 - Math.cos(leave));
  const least = r * 0.985;
  bow(air, foot, first, second, tip, one.pole, swing);
  for (let i = 0; i <= PIECES; i++) {
    outside(air, i, least);
    if (i) reach[i] = (reach[i - 1] as number) + step(air, i);
  }
  const lies = (TURN - leave) * one.wide;
  const whole = lies + (reach[PIECES] as number);
  const settled = soft(0.8, 1, t);
  let i = 0;
  for (let k = 0; k < K; k++) {
    const along = (whole * k) / (K - 1);
    if (along <= lies) lie(path, k, one, drift, late, TURN - along / one.wide);
    else {
      while (i < PIECES - 1 && (reach[i + 1] as number) < along - lies) i++;
      const [a, b] = [reach[i] as number, reach[i + 1] as number];
      between(path, k, air, i, Math.min(1, (along - lies - a) / (b - a || 1)));
    }
    if (settled) toward(path, k, settled, root, bend, to);
    outside(path, k, least);
    path[k * 3] = (path[k * 3] as number) + core.x;
    path[k * 3 + 1] = (path[k * 3 + 1] as number) + core.y;
  }
  return path;
}
