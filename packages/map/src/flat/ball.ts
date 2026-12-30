import type { Ball } from '../ball.ts';
import type { Rgb } from '../types.ts';
import { cross, mix, norm, outward, rnd, TAU, type V3 } from '../vec.ts';
import { goneAt, STEP, shown, YARN } from '../wind.ts';

export type Paints = { own: Rgb; dyes: Rgb[]; red: Rgb; leaking: number };

/** From one thread to the next, the length of one twist, and how far that leans across the thread. */
const [NEXT, TWIST, LEAN] = [YARN * 2.02, YARN * 1.5, 0.62];
/** The lamp is at the upper left. */
const [LX, LY, LZ] = norm([-0.5, 0.55, 0.72]);
const FIBRES = Float32Array.from({ length: 256 }, (_, n) => 0.86 + 0.28 * rnd(n * 3.1));
/** From linear light to what a screen shows. */
const SHOWN = Uint8Array.from({ length: 1025 }, (_, n) => Math.round(255 * (n / 1024) ** (1 / 2.2)));
const bright = (v: number) => SHOWN[v >= 1 ? 1024 : (v * 1024) | 0] as number;

/** As a part of a whole turn. Quick, and right to a hundredth of a radian. */
function angle(y: number, x: number): number {
  const ax = Math.abs(x);
  const ay = Math.abs(y);
  const t = ax > ay ? ay / ax : ax / (ay + 1e-9);
  const a = t * (0.9724 - 0.1919 * t * t);
  const b = ax > ay ? a : Math.PI / 2 - a;
  const c = x < 0 ? Math.PI - b : b;
  return (y < 0 ? -c : c) / TAU;
}

/** Numbers for each band: its pole, two directions square to that, twists, size, lean, leak, colour and light. */
const PART = 17;
/** The bands that can be seen, the outer ones first. */
function bandsOf({ winding, axes, r, plain }: Ball, { own, dyes, red, leaking }: Paints) {
  const { rounds, threads, most, poles } = winding;
  const gone = goneAt(winding, r);
  const [from, many] = shown(winding, r, gone);
  const [first, count] = [from / threads, Math.ceil(many / threads)];
  const all = new Float32Array(count * PART);
  for (let i = 0; i < count; i++) {
    const at = (first + i) * threads * 8;
    const pole = outward(axes, poles[first + i] as V3);
    // Taken from the ball and not from the room, or the plies would run along the thread as it turns.
    const own1 = poles[first + i] as V3;
    const side = outward(axes, norm(cross(Math.abs(own1[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], own1)));
    const size = most - YARN - (first + i) * STEP;
    const lean = rounds[at + 3] as number;
    const dye = rounds[at + 4] as number;
    const leaks = (dye < 0 || plain > 0.5) && (rounds[at + 6] as number) > 0 ? leaking : 0;
    const dyed = (dyes[dye] as Rgb | undefined)?.map((v, n) => mix(v, own[n] as number, plain));
    const colour = leaks === 1 ? red : (dyed ?? own);
    const light = (rounds[at + 5] as number) * Math.max(0.5, 1 - (i / count) * 0.6);
    const twists = Math.round((TAU * size) / TWIST);
    all.set([...pole, ...side, ...cross(pole, side), twists, size, lean * size, leaks], i * PART);
    all.set([...colour.map((v) => v * light), light], i * PART + 13);
  }
  // Of the outermost band some threads may already be off.
  return { all, count, threads, skip: Math.floor(gone) - from };
}

/**
 * Draws a ball point by point: which thread is on top there, where on its round side, and how much light that gets. That
 * is far quicker than to draw every thread as a line, and looks rounder. Only the rows from `top` to `foot`, if asked.
 */
export function drawBall(
  picture: ImageData,
  ball: Ball,
  scale: number,
  paints: Paints,
  top = 0,
  foot = picture.height,
): void {
  const { width: side, data } = picture;
  const out = new Uint32Array(data.buffer);
  const { all, count, threads, skip } = bandsOf(ball, paints);
  const R = ball.r * scale;
  const half = threads / 2;
  const twisted = NEXT * scale > 3.4;
  const [redR, redG, redB] = paints.red;
  const [ownR, ownG, ownB] = paints.own;
  const get = (at: number) => all[at] as number;
  for (let py = top; py < Math.min(side, foot); py++) {
    const y = (side / 2 - py - 0.5) / R;
    for (let px = 0; px < side; px++) {
      const x = (px + 0.5 - side / 2) / R;
      const off = x * x + y * y;
      const edge = off > 0.9 ? (1 - Math.sqrt(off)) * R + 0.5 : 1;
      if (edge <= 0) {
        out[py * side + px] = 0;
        continue;
      }
      const z = off < 1 ? Math.sqrt(1 - off) : 0;
      let n = 0;
      let k = 0;
      let near = 9;
      for (; n < count * PART; n += PART) {
        const t = get(n) * x + get(n + 1) * y + get(n + 2) * z;
        k = (t * get(n + 10) - get(n + 11)) / NEXT + half;
        if (k >= 0 && k < threads && (n || k >= skip)) break;
        // The nearer the edge of a band above, the darker it is under it.
        const by = k < 0 ? -k : k - threads;
        if (by < near && (n || !skip)) near = by;
      }
      let r = ownR * 0.05;
      let g = ownG * 0.05;
      let b = ownB * 0.05;
      if (n < count * PART) {
        const thread = k | 0;
        const u = (k - thread) * 2 - 1;
        const ax = get(n);
        const ay = get(n + 1);
        const az = get(n + 2);
        r = get(n + 13);
        g = get(n + 14);
        b = get(n + 15);
        if (get(n + 12) === 0.5 && thread === 2) {
          r = redR * get(n + 16);
          g = redG * get(n + 16);
          b = redB * get(n + 16);
        }
        const up = Math.sqrt(1 - u * u * 0.96);
        let mx = x * up + ax * u * 0.9;
        let my = y * up + ay * u * 0.9;
        let mz = z * up + az * u * 0.9;
        let light = 0.35 + 0.65 * up;
        if (twisted) {
          const here = x * get(n + 3) + y * get(n + 4) + z * get(n + 5);
          const there = x * get(n + 6) + y * get(n + 7) + z * get(n + 8);
          const turn = angle(there, here) * get(n + 9) + u * LEAN + thread * 0.37;
          const ply = Math.floor(turn);
          const v = (turn - ply) * 2 - 1;
          mx += ((ay * z - az * y) * 0.8 + ax * 0.5) * v * 0.7;
          my += ((az * x - ax * z) * 0.8 + ay * 0.5) * v * 0.7;
          mz += ((ax * y - ay * x) * 0.8 + az * 0.5) * v * 0.7;
          const long = Math.sqrt(mx * mx + my * my + mz * mz);
          mx /= long;
          my /= long;
          mz /= long;
          const fibre = FIBRES[((v * 7 + u * 3 + 40) * 5 + ply * 31 + thread * 57) & 255] as number;
          light *= (1 - 0.72 * v * v * v * v) * fibre;
        }
        const lit = mx * LX + my * LY + mz * LZ;
        light *= 0.34 + 1.16 * Math.max(0, lit);
        if (near < 1.6) light *= 0.42 + 0.3625 * near;
        // The side that is turned away from the lamp, and what is close to the table.
        light *= 0.62 + 0.38 * (x * LX + y * LY + z * LZ);
        r = r * light + 0.012;
        g = g * light + 0.012;
        b = b * light + 0.016;
      }
      const alpha = edge >= 1 ? 255 : (edge * 255) | 0;
      out[py * side + px] = (alpha << 24) | (bright(b) << 16) | (bright(g) << 8) | bright(r);
    }
  }
}
