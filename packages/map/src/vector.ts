export type Point = readonly [x: number, y: number, z: number];

export const dot = (a: Point, b: Point): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const size = (a: Point): number => Math.sqrt(dot(a, a));
export const cross = (a: Point, b: Point): Point => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const mix = (a: Point, b: Point, t: number): Point => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
/** `a` and so much of `b`. */
export const plus = (a: Point, b: Point, t: number): Point => [
  a[0] + b[0] * t,
  a[1] + b[1] * t,
  a[2] + b[2] * t,
];
/** The same way, but this long. */
export const long = (a: Point, to: number): Point => {
  const by = to / (size(a) || 1);
  return [a[0] * by, a[1] * by, a[2] * by];
};
/** From 0 to 1 between two values, without a jolt at either end. */
export const soft = (from: number, to: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
/** A bow from one point to another that sets out along `da` and comes in along `db`. */
export const bent = (a: Point, da: Point, b: Point, db: Point, t: number): Point => {
  const s = 1 - t;
  const [p, q, m, n] = [s * s * (1 + 2 * t), s * s * t, t * t * (3 - 2 * t), -t * t * s];
  return plus(plus(plus([a[0] * p, a[1] * p, a[2] * p], da, q), b, m), db, n);
};

/** Where the three axes of a turned thing point. */
export type Matrix = readonly [Point, Point, Point];
export const NONE: Matrix = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];
export const rotate = ([a, b, c]: Matrix, [x, y, z]: Point): Point => [
  a[0] * x + b[0] * y + c[0] * z,
  a[1] * x + b[1] * y + c[1] * z,
  a[2] * x + b[2] * y + c[2] * z,
];
export const unrotate = ([a, b, c]: Matrix, p: Point): Point => [dot(a, p), dot(b, p), dot(c, p)];
/** Turned further about an axis, by as much as the axis is long. */
export function spun([a, b]: Matrix, axis: Point): Matrix {
  const by = size(axis);
  const [sin, cos] = [by ? Math.sin(by) / by : 1, by ? (1 - Math.cos(by)) / (by * by) : 0.5];
  const turn = (p: Point): Point => {
    const side = cross(axis, p);
    return plus(plus(p, side, sin), cross(axis, side), cos);
  };
  // Set upright again every time, or thousands of small steps would bend it.
  const x = long(turn(a), 1);
  const y = long(plus(turn(b), x, -dot(turn(b), x)), 1);
  return [x, y, cross(x, y)];
}
