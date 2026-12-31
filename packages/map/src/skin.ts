import type { Ball } from './ball.ts';
import type { Ring } from './drape.ts';
import { apart } from './touch.ts';
import type { Rgb } from './types.ts';
import { clamp, cross, dot, mix, norm, outward, type V3 } from './vec.ts';
import { goneAt, YARN } from './wind.ts';

/** Numbers for each band. */
const PART = 16;
/** Bands of a ball that are drawn, from the outermost inwards. Under the last one everything is wool. */
export const LAYERS = 30;

export type Paints = {
  /** Its own yarn, that of all the others, and what leaks. */
  own: Rgb;
  dyes: Rgb[];
  red: Rgb;
  /** 1 when something leaks, 0.5 when that is only possible. */
  leaking: number;
};

/** One band of windings as it lies on a ball now. */
export type Laid = {
  /** What it goes around, and where its rounds begin. */
  pole: V3;
  side: V3;
  /** How far off the middle it lies, in radians on the largest ball. */
  lean: number;
  colour: Rgb;
  /** All of it is red, only the thread in its middle, or none. */
  leaks: number;
};

/** A band of a ball, counted from the outermost of a new one. */
export function bandAt({ winding, axes, plain }: Ball, at: number, paints: Paints): Laid {
  const { rounds, threads, poles } = winding;
  const own = poles[at] as V3;
  const row = at * threads * 8;
  const dye = rounds[row + 4] as number;
  const leaks = (dye < 0 || plain > 0.5) && (rounds[row + 6] as number) > 0 ? paints.leaking : 0;
  const dyed = paints.dyes[dye]?.map((v, n) => mix(v, paints.own[n] as number, plain)) as Rgb | undefined;
  return {
    pole: outward(axes, own),
    // Taken from the ball and not from the room, or the plies would run along the thread as it turns.
    side: outward(axes, norm(cross(Math.abs(own[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], own))),
    lean: rounds[row + 3] as number,
    colour: leaks === 1 ? paints.red : (dyed ?? paints.own),
    leaks,
  };
}

/**
 * Four times four numbers for each band: its pole and how far off the middle it lies, where it begins and how many
 * threads it has, its colour and its number, and at which winding a finger is and how far they go apart there.
 */
export function skinOf(ball: Ball, paints: Paints, ring: Ring | null) {
  const { winding, r } = ball;
  const { threads, poles } = winding;
  const gone = goneAt(winding, r);
  const first = Math.min(poles.length - 1, Math.floor(gone / threads + 1e-6));
  const bands = new Float32Array(LAYERS * PART);
  const dimmed = (tone: Rgb): Rgb => {
    const grey = tone[0] * 0.3 + tone[1] * 0.55 + tone[2] * 0.15;
    return tone.map((v) => mix(v, mix(v, grey, 0.35) * 0.5, ball.dim)) as Rgb;
  };
  let row = 0;
  if (ring) {
    bands.set([...ring.pole, 0, ...ring.foot, 1, ...dimmed(paints.own), 0], 0);
    row = 1;
  }
  for (let at = first; row < LAYERS; at++, row++) {
    const { pole, side, lean, colour, leaks } = bandAt(ball, Math.min(poles.length - 1, at), paints);
    const number = (at % 97) / 97;
    bands.set([...pole, lean, ...side, threads, ...dimmed(colour), number], row * PART);
    if (leaks === 0.5) bands[row * PART + 11] = number + 2;
  }
  const many = Array.from({ length: LAYERS }, (_, n) => bands[n * PART + 7] as number);
  const at = many.map((_, n) => {
    const [x, y, z, lean] = bands.subarray(n * PART) as unknown as [number, number, number, number];
    return (Math.asin(clamp(dot(ball.tip, [x, y, z]), -1, 1)) - lean) * (r / YARN / 2);
  });
  for (const [n, wide] of apart(ball.parted, at, many).entries())
    bands.set([(at[n] as number) + (many[n] as number) / 2, wide], n * PART + 12);
  return { bands, off: gone - first * threads };
}
