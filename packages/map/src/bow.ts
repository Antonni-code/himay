import type { Point } from './vector.ts';

/** Points per strand. */
export const K = 18;
/** Pieces the loose part of a thread is measured in. */
export const PIECES = 16;

/** The points of one strand, x, y and z after each other. The last one is the free end. */
export type Path = Float32Array;
/** A curve from one point to another, bent through a third. */
export type Curve = { from: Point; bend: Point; to: Point };
type Row = Float32Array | Float64Array;
type Axis = 0 | 1 | 2;

/** What each of the four points of a curve weighs, for every step along it. */
const weights = (steps: number) =>
  Float64Array.from({ length: (steps + 1) * 4 }, (_, n) => {
    const t = Math.floor(n / 4) / steps;
    const s = 1 - t;
    return [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t][n % 4] as number;
  });
const FIXED = weights(K - 1);
const LOOSE = weights(PIECES);
const SWAY = Float64Array.from({ length: PIECES + 1 }, (_, i) => Math.sin((Math.PI * i) / PIECES));

/** One number of one point of a curve. */
const bent = (by: Float64Array, at: number, a: number, b: number, c: number, d: number): number =>
  a * (by[at * 4] as number) +
  b * (by[at * 4 + 1] as number) +
  c * (by[at * 4 + 2] as number) +
  d * (by[at * 4 + 3] as number);
const fixed = (k: number, axis: Axis, from: Point, bend: Point, to: Point): number =>
  bent(FIXED, k, from[axis], bend[axis], bend[axis] + (to[axis] - bend[axis]) * 0.35, to[axis]);

export function curve(path: Path, { from, bend, to }: Curve): Path {
  for (let k = 0; k < K; k++)
    for (let axis = 0; axis < 3; axis++) path[k * 3 + axis] = fixed(k, axis as Axis, from, bend, to);
  return path;
}

/** Moves a point towards its place on the curve where the thread will stay. */
export function toward(path: Path, k: number, share: number, from: Point, bend: Point, to: Point) {
  for (let axis = 0; axis < 3; axis++) {
    const at = path[k * 3 + axis] as number;
    path[k * 3 + axis] = at + (fixed(k, axis as Axis, from, bend, to) - at) * share;
  }
}

/** A loose thread between its four points, blown out to one side. */
export function bow(row: Row, a: Point, b: Point, c: Point, d: Point, side: Point, swing: number) {
  for (let i = 0; i <= PIECES; i++)
    for (let n = 0; n < 3; n++) {
      const axis = n as Axis;
      row[i * 3 + axis] =
        bent(LOOSE, i, a[axis], b[axis], c[axis], d[axis]) + side[axis] * swing * (SWAY[i] as number);
    }
}

/** Keeps a point at least this far from the middle of the ball. */
export function outside(row: Row, at: number, least: number) {
  const j = at * 3;
  const [x, y, z] = [row[j] as number, row[j + 1] as number, row[j + 2] as number];
  const far = Math.sqrt(x * x + y * y + z * z) || 1;
  if (far >= least) return;
  row[j] = (x * least) / far;
  row[j + 1] = (y * least) / far;
  row[j + 2] = (z * least) / far;
}

/** How far a point is from the one before it. */
export function step(row: Row, at: number): number {
  const j = at * 3;
  const x = (row[j] as number) - (row[j - 3] as number);
  const y = (row[j + 1] as number) - (row[j - 2] as number);
  const z = (row[j + 2] as number) - (row[j - 1] as number);
  return Math.sqrt(x * x + y * y + z * z);
}

/** Sets a point part of the way between two others. */
export function between(path: Path, k: number, row: Row, at: number, share: number) {
  for (let axis = 0; axis < 3; axis++) {
    const from = row[at * 3 + axis] as number;
    path[k * 3 + axis] = from + ((row[at * 3 + 3 + axis] as number) - from) * share;
  }
}
