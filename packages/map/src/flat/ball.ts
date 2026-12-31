import type { Ball } from '../ball.ts';
import type { Ring } from '../drape.ts';
import { bandAt, type Paints } from '../skin.ts';
import { apart } from '../touch.ts';
import { cross, dot, norm, TAU, type V3 } from '../vec.ts';
import { goneAt, shown, YARN } from '../wind.ts';
import { seenFrom } from './sizes.ts';

/** The lamp is at the upper left. */
const [LX, LY, LZ] = norm([-0.55, 0.62, 0.56]);
/** From linear light to what a screen shows. */
const SHOWN = Uint8Array.from({ length: 1025 }, (_, n) => Math.round(255 * (n / 1024) ** (1 / 2.2)));
const bright = (v: number) => SHOWN[v >= 1 ? 1024 : (v * 1024) | 0] as number;
/** Every thread is a little lighter or darker than the next. */
const OWN = Float32Array.from({ length: 256 }, (_, n) => 0.88 + 0.24 * ((n * 0.754877) % 1));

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

/** Numbers for each band: its pole, two directions square to that, its lean, leak, colour, and how a finger is on it. */
const PART = 18;
/** The bands that can be seen, the outer ones first. The winding that the loose end goes on in lies over them all. */
function bandsOf(ball: Ball, paints: Paints, ring: Ring | null) {
  const { winding, r, tip } = ball;
  const { threads } = winding;
  const gone = goneAt(winding, r);
  const [from, many] = shown(winding, r, gone);
  const [first, over] = [from / threads, ring ? 1 : 0];
  const count = Math.ceil(many / threads) + over;
  const all = new Float32Array(count * PART);
  const [to, own]: [number[], number[]] = [[], []];
  for (let i = 0; i < count; i++) {
    const { pole, side, lean, colour, leaks } =
      ring && !i
        ? { pole: ring.pole, side: ring.foot, lean: 0, colour: paints.own, leaks: 0 }
        : bandAt(ball, first + i - over, paints);
    const light = Math.max(0.5, 1 - (i / count) * 0.6);
    own.push(ring && !i ? 1 : threads);
    to.push((dot(tip, pole) - lean) * (r / YARN / 2));
    all.set([...pole, ...side, ...cross(pole, side), lean, leaks], i * PART);
    all.set([...colour.map((v) => v * light)], i * PART + 12);
  }
  for (const [i, wide] of apart(ball.parted, to, own).entries())
    all.set([wide, (to[i] as number) + (own[i] as number) / 2], i * PART + 15);
  // Of the outermost band some threads may already be off.
  return { all, count, threads, over, skip: Math.floor(gone) - from };
}

/**
 * Draws a ball point by point: which thread is on top there, where on its round side, and how much light its fibres get.
 * That is far quicker than to draw every thread as a line, and rounder. Only the rows from `top` to `foot`, if asked.
 */
export function drawBall(
  picture: ImageData,
  ball: Ball,
  scale: number,
  paints: Paints,
  ring: Ring | null = null,
  top = 0,
  foot = picture.height,
): void {
  const { width: side, data } = picture;
  const out = new Uint32Array(data.buffer);
  const { all, count, threads, over, skip } = bandsOf(ball, paints, ring);
  const R = ball.r * scale;
  const { data: wool, find } = seenFrom(YARN * 2 * scale);
  /** Threads that would fit side by side from the middle to the edge, and thicknesses once around. */
  const row = ball.r / YARN / 2;
  const round = Math.max(1, Math.round((TAU * row) / 16)) * 16;
  const [redR, redG, redB] = paints.red;
  const [ownR, ownG, ownB] = paints.own;
  const { parted, sunk } = ball;
  const ran = ring?.ran ?? 0;
  const [tx, ty, tz] = ball.tip as V3;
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
      const far = (x - tx) ** 2 + (y - ty) ** 2 + (z - tz) ** 2;
      const parts = parted > 0.01 && far < 210 / (row * row);
      let [n, k, u, near, own] = [0, 0, 0, 9, threads];
      for (; n < count * PART; n += PART) {
        const lies = n / PART;
        own = lies < over ? 1 : threads;
        k = (get(n) * x + get(n + 1) * y + get(n + 2) * z - get(n + 9)) * row + own / 2;
        const from = lies === over ? skip : 0;
        let wide = 0;
        if (parts && get(n + 15) > 0.02) {
          const along = (get(n + 6) * (x - tx) + get(n + 7) * (y - ty) + get(n + 8) * (z - tz)) * (row / 7);
          wide = get(n + 15) * Math.exp(-along * along);
        }
        // The nearer the edge of a band above, the darker it is under it.
        let by = k < from ? from - k : k - own;
        if (wide > 0.02) {
          // A finger pushes them aside one by one, so none is ever cut.
          const [first, to] = [Math.floor(k) - 3, get(n + 16)];
          by = 9;
          let here = 0;
          for (let m = Math.max(from, first); m < Math.min(own, first + 7); m++) {
            const at = m + 0.5 - to;
            const s = Math.min(1, Math.abs(at) / 0.35);
            const aside = wide * Math.sign(at) * s * s * (3 - 2 * s) * Math.exp(-at * at * 0.05);
            const d = k - m - 0.5 - aside;
            if (Math.abs(d) - 0.5 >= by) continue;
            by = Math.abs(d) - 0.5;
            [here, u] = [m, d * 2];
          }
          if (by < 0) {
            k = here;
            break;
          }
        } else if (by < 0) {
          u = (k % 1) * 2 - 1;
          k = Math.floor(k);
          break;
        }
        if (by < near) near = by;
      }
      let [r, g, b] = [ownR * 0.05, ownG * 0.05, ownB * 0.05];
      if (n < count * PART) {
        const [ax, ay, az] = [get(n), get(n + 1), get(n + 2)];
        [r, g, b] = [get(n + 12), get(n + 13), get(n + 14)];
        if (get(n + 10) === 0.5 && k === own >> 1) [r, g, b] = [redR, redG, redB];
        const here = x * get(n + 3) + y * get(n + 4) + z * get(n + 5);
        const there = x * get(n + 6) + y * get(n + 7) + z * get(n + 8);
        const number = (n * 7 + k * 57) & 255;
        const at = find(angle(there, here) * round + (n < over * PART ? ran : number * 0.37), u);
        // Which way the fibre there looks: across the thread, along it, and out of it.
        const lx = (wool[at] as number) / 127.5 - 1;
        const ly = (wool[at + 1] as number) / 127.5 - 1;
        const up = Math.sqrt(Math.max(0.04, 1 - lx * lx - ly * ly));
        const mx = x * up + ax * lx + (ay * z - az * y) * ly;
        const my = y * up + ay * lx + (az * x - ax * z) * ly;
        const mz = z * up + az * lx + (ax * y - ay * x) * ly;
        let deep = near < 1.6 ? 0.36 + 0.4 * near : 1;
        if (sunk > 0.01) deep *= 1 - sunk * 0.5 * Math.exp(-far * 9);
        const shine = (wool[at + 2] as number) * 0.005 * (0.2 + 0.8 * deep);
        const day = Math.max(0, (mx * LX + my * LY + mz * LZ + 0.34) / 1.34);
        // The side that is turned away from the lamp, and what is close to the table.
        const turned = Math.min(1, Math.max(0, (x * LX + y * LY + z * LZ + 0.42) / 0.64));
        const much = shine * shine * (1.85 * day * Math.sqrt(day) * turned + 0.36) * (OWN[number] as number);
        const cover = (wool[at + 3] as number) / 255;
        const light = much * cover + 0.02 * (1 - cover);
        [r, g, b] = [r * light + 0.006, g * light + 0.006, b * light + 0.01];
      }
      const alpha = edge >= 1 ? 255 : (edge * 255) | 0;
      out[py * side + px] = (alpha << 24) | (bright(b) << 16) | (bright(g) << 8) | bright(r);
    }
  }
}
