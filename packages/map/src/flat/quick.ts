import type { Point } from '../vector.ts';

export const TURN = Math.PI * 2;
/** The same lamp as on the graphics card, at the upper left. */
export const LAMP: Point = [-0.4774, -0.6493, 0.592];
/** Sines, looked up: there are millions of them in a second. */
const WAVES = Float32Array.from({ length: 1024 }, (_, at) => Math.sin((at / 1024) * TURN));
export const wave = (angle: number) => WAVES[((angle * 162.97466) | 0) & 1023] as number;
/** To a hundred-thousandth, and three times as fast as the exact ones. */
export function atan2(y: number, x: number): number {
  const far = Math.abs(x);
  const near = Math.abs(y);
  const steep = near > far;
  const t = steep ? far / near : near / (far || 1);
  const q = t * t;
  const sum = 0.19354346 + q * (-0.11643287 + q * (0.05265332 - 0.0117212 * q));
  let angle = t * (0.99997726 + q * (-0.33262347 + q * sum));
  if (steep) angle = Math.PI / 2 - angle;
  if (x < 0) angle = Math.PI - angle;
  return y < 0 ? -angle : angle;
}
export function asin(x: number): number {
  const a = Math.abs(x);
  const rest = Math.sqrt(1 - a) * (1.5707288 + a * (-0.2121144 + a * (0.074261 - 0.0187293 * a)));
  return x < 0 ? rest - Math.PI / 2 : Math.PI / 2 - rest;
}
export const chance = (a: number, b: number) => {
  const sum = Math.sin(a * 12.99 + b * 78.23) * 43758.5;
  return sum - Math.floor(sum);
};
