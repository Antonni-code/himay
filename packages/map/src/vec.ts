export type V3 = [number, number, number];
/** The three directions of something that turns, in the room it lies in. */
export type Axes = [V3, V3, V3];

export const TAU = Math.PI * 2;
export const clamp = (v: number, least = 0, most = 1) => Math.max(least, Math.min(most, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** From 0 to 1 while `v` goes from `a` to `b`, slow at both ends. */
export const soft = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** How much of the way is gone after `dt` seconds, for something that gets there `rate` times a second. */
export const ease = (rate: number, dt: number) => 1 - Math.exp(-dt * rate);

export const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
/** So much of one direction and so much of another. */
export const blend = (a: V3, ka: number, b: V3, kb: number): V3 => [
  a[0] * ka + b[0] * kb,
  a[1] * ka + b[1] * kb,
  a[2] * ka + b[2] * kb,
];
export const norm = (a: V3): V3 => {
  const long = Math.hypot(...a) || 1;
  return [a[0] / long, a[1] / long, a[2] / long];
};
/** A direction of something that has turned, as one in the room. */
export const outward = (m: Axes, q: V3): V3 => [
  m[0][0] * q[0] + m[1][0] * q[1] + m[2][0] * q[2],
  m[0][1] * q[0] + m[1][1] * q[1] + m[2][1] * q[2],
  m[0][2] * q[0] + m[1][2] * q[1] + m[2][2] * q[2],
];

export const AXES: Axes = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];
/** Turns something `by` radians around `axis`. */
export function turn(m: Axes, axis: V3, by: number): Axes {
  if (!by || !Math.hypot(...axis)) return m;
  const k = norm(axis);
  const [c, s] = [Math.cos(by), Math.sin(by)];
  const one = (v: V3): V3 => add(add([v[0] * c, v[1] * c, v[2] * c], cross(k, v), s), k, dot(k, v) * (1 - c));
  // Small errors add up over many turns, so the three are made square to each other again.
  const a = norm(one(m[0]));
  const b = one(m[1]);
  const straight = norm(add(b, a, -dot(a, b)));
  return [a, straight, cross(a, straight)];
}

/** How far something has turned around `axis` between two moments, in radians. For small turns. */
export const turned = (was: Axes, now: Axes, axis: V3) =>
  was.reduce((sum, v, n) => sum + dot(cross(v, now[n] as V3), axis), 0) / 2;

/** A steady number from 0 to 1. */
export const rnd = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
