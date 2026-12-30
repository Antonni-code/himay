import { type Ball, LAYERS } from '../ball.ts';
import { LONG } from '../fibres.ts';
import type { Rgb } from '../gl/frame.ts';
import { cross } from '../vector.ts';
import { chance, LAMP } from './quick.ts';

const TURN = Math.PI * 2;
/** Yarn for every radian of the winding on top. It shows the same fibres as the yarn that leaves it, and closes without a seam. */
export const ringed = (wide: number): number => (Math.round(TURN / wide / 4) * 4) / TURN;

/** The ball as it is now, in plain numbers, so that another thread can be told. */
export type Wound = ReturnType<Ball['front']> & {
  /** The winding on top, which the loose yarn goes on in, and then the bands under it. */
  layers: ReturnType<Ball['ring']>[];
  wide: number;
};
export const wound = (ball: Ball): Wound => ({
  ...ball.front(),
  layers: [ball.ring(), ...ball.layers().map((band) => ({ ...band, ran: 0 }))].slice(0, LAYERS),
  wide: ball.wide(),
});
export type Weave = {
  ball: Wound;
  /** All yarns there are, see `dye.ts`. */
  yarns: Rgb[];
  dark: boolean;
  /** The finger on the ball, in radii from its middle, and how deep it goes. */
  touch: { x: number; y: number; much: number };
};

/** Windings of a band that have a shade of their own. Only the deepest band has more than these, and starts over. */
export const KEPT = 64;
/**
 * Numbers for every band, filled anew for every picture: its pole, how far off it lies, where it begins, how many windings,
 * its third axis, how far it reaches to both sides, its number, the lamp across it, its colour, and the lamp on its pole.
 */
export const ROW = 21;
export const bands = new Float64Array(LAYERS * ROW);
/** How bright every winding is, and where in the picture of the fibres it starts. */
export const shades = new Float32Array(LAYERS * KEPT);
export const starts = new Float32Array(LAYERS * KEPT);
/** How much deeper each colour gets in its own shade. */
export const depths = new Float32Array(LAYERS * 3);

export function pack({ ball, yarns }: Weave): number {
  const { layers, wide } = ball;
  layers.forEach(({ index, u, pole, lean, threads, yarn, ran }, n) => {
    const all = n === layers.length - 1 ? 999 : threads;
    const half = (all * 0.5 + 2.2) * wide;
    const low = Math.sin(Math.max(-Math.PI / 2, lean - half));
    const high = Math.sin(Math.min(Math.PI / 2, lean + half));
    const own = ((index % 97) + 97) % 97;
    const wool = yarns[yarn] as Rgb;
    const sun = pole[0] * LAMP[0] + pole[1] * LAMP[1] + pole[2] * LAMP[2];
    const sides = [...cross(pole, u), low, high, own, ...cross(LAMP, pole)];
    bands.set([...pole, lean, ...u, all, ...sides, ...wool, sun], n * ROW);
    depths.set(
      wool.map((value) => 0.55 * Math.log(Math.max(0.02, value))),
      n * 3,
    );
    for (let at = 0; at < Math.min(all, KEPT); at++) {
      shades[n * KEPT + at] = 0.88 + 0.22 * chance(own * 40 + at, 3);
      starts[n * KEPT + at] = n ? chance(own * 40 + at, 2) * 9 : ran % LONG;
    }
  });
  return layers.length;
}

/** Pixels of the squares in which the picture is worked out. */
export const PART = 16;
export const NOBODY = 255;
/** Room for the list of one square, with an end. */
export const HIDES = LAYERS + 1;
/** Lists the bands that may go through a square of the picture, from the outermost inwards. */
function near(into: Uint8Array, at: number, count: number, x: number, y: number, wide: number, more: number) {
  const place = (sx: number, sy: number) => {
    const far = Math.hypot(sx, sy);
    return far >= 1 ? ([sx / far, sy / far, 0] as const) : ([sx, sy, Math.sqrt(1 - far * far)] as const);
  };
  const [mx, my, mz] = place(x + wide / 2, y + wide / 2);
  let reach = 0;
  for (const [sx, sy] of [
    [x, y],
    [x + wide, y],
    [x, y + wide],
    [x + wide, y + wide],
  ] as const) {
    const [px, py, pz] = place(sx, sy);
    reach = Math.max(reach, Math.hypot(px - mx, py - my, pz - mz));
  }
  reach = reach * 1.1 + more;
  let o = at;
  for (let n = 0; n < count; n++) {
    const b = n * ROW;
    const d = mx * (bands[b] as number) + my * (bands[b + 1] as number) + mz * (bands[b + 2] as number);
    if (d > (bands[b + 11] as number) - reach && d < (bands[b + 12] as number) + reach) into[o++] = n;
  }
  into[o] = NOBODY;
}

/** For every row of a picture the bands that may be seen in each of its squares. The others need not be looked at. */
export function planned(side: number, r: number, count: number, more: number): (row: number) => Uint8Array {
  const many = Math.ceil(side / PART);
  const lists = new Uint8Array(many * HIDES);
  let done = Number.NEGATIVE_INFINITY;
  return (row) => {
    if (row >= done + PART || row < done) {
      done = row;
      for (let n = 0; n < many; n++)
        near(lists, n * HIDES, count, (n * PART - side / 2) / r, (row - side / 2) / r, PART / r, more);
    }
    return lists;
  };
}
