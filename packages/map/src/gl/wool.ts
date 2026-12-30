import type { Pin } from '../pins.ts';
import type { Rgb } from '../types.ts';
import { add, type V3 } from '../vec.ts';
import { COMPANY, SITE, type Winding, YARN } from '../wind.ts';
import type { Engine } from './engine.ts';
import type { Kind } from './scene.ts';
import { BALL, THREAD } from './yarn.ts';

/** Points of one loose yarn, and how many pieces of it are drawn. */
const FINE = 256;
export const PIECES = 64;

/** The two ways a ball is wound. Every ball on the table is a copy of one of them. */
export function createWool(engine: Engine) {
  const { gl } = engine;
  const made = [SITE, COMPANY].map((winding) => {
    const rounds = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, rounds);
    gl.bufferData(gl.ARRAY_BUFFER, winding.rounds, gl.STATIC_DRAW);
    return [winding, rounds] as const;
  });
  const kind = engine.yarn(BALL, 60, 9, 150);
  // The programs are the same, so only what they are copies of has to be bound anew.
  const kinds = new Map<Winding, Kind>(
    made.map(([winding, rounds]) => [winding, { ...kind, bind: (from) => engine.each(rounds, 2, from) }]),
  );
  return (winding: Winding) => kinds.get(winding) as Kind;
}

/** Holds the course of every loose yarn, one in each row. */
export function createThreads(engine: Engine, rows: number) {
  const { gl } = engine;
  const texture = gl.createTexture();
  const data = new Float32Array(FINE * rows * 4);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, FINE, rows, 0, gl.RGBA, gl.FLOAT, null);
  for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
    gl.texParameteri(gl.TEXTURE_2D, key, gl.NEAREST);
  return {
    texture,
    rows,
    kind: engine.yarn(THREAD, 6, 12, 22),
    lay(row: number, points: V3[]) {
      const way = smooth(points, FINE);
      for (let i = 0; i < FINE; i++) data.set(way[i] as number[], (row * FINE + i) * 4);
    },
    send(used: number) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, FINE, Math.max(1, used), gl.RGBA, gl.FLOAT, data);
    },
  };
}

/** A smooth line through points, as `many` steps of the same length: x, y, z, and how much yarn lies before it. */
export function smooth(points: V3[], many: number): [number, number, number, number][] {
  const last = points.length - 1;
  const get = (i: number) => points[Math.max(0, Math.min(last, i))] as V3;
  const fine: V3[] = [];
  for (let i = 0; i < last; i++) {
    const [a, b, c, d] = [get(i - 1), get(i), get(i + 1), get(i + 2)];
    for (let k = 0; k < 12; k++) {
      const t = k / 12;
      const one = (x: 0 | 1 | 2) =>
        0.5 *
        (2 * b[x] +
          (c[x] - a[x]) * t +
          (2 * a[x] - 5 * b[x] + 4 * c[x] - d[x]) * t * t +
          (3 * b[x] - a[x] - 3 * c[x] + d[x]) * t * t * t);
      fine.push([one(0), one(1), one(2)]);
    }
  }
  fine.push(get(last));
  const long = [0];
  for (let i = 1; i < fine.length; i++)
    long.push((long[i - 1] as number) + Math.hypot(...add(fine[i] as V3, fine[i - 1] as V3, -1)));
  const all = long.at(-1) as number;
  let j = 0;
  return Array.from({ length: many }, (_, i) => {
    const m = (all * i) / (many - 1);
    while (j < fine.length - 2 && (long[j + 1] as number) < m) j++;
    const [from, to] = [long[j] as number, long[j + 1] ?? all];
    const [p, q] = [fine[j] as V3, (fine[j + 1] ?? fine[j]) as V3];
    const t = Math.min(1, (m - from) / (to - from || 1));
    return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t, m / YARN];
  });
}

/** Pins: needles of steel with heads of glass. */
export function createPins(engine: Engine) {
  const { gl } = engine;
  const buffer = gl.createBuffer();
  const bind = (from: number) => engine.each(buffer, 3, from);
  return {
    heads: engine.pin(true, bind),
    needles: engine.pin(false, bind),
    send(pins: Pin[], tint: (pin: Pin) => { colour: Rgb; dim: number }) {
      const data = new Float32Array(pins.length * 12);
      for (const [n, pin] of pins.entries()) {
        const { colour, dim } = tint(pin);
        data.set([...pin.foot, pin.r * 0.13, ...pin.head, pin.r, ...colour, dim], n * 12);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    },
  };
}
