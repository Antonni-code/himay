import { first, LONG } from '../fibres.ts';
import type { Rgb } from '../gl/frame.ts';
import { paper } from './paper.ts';
import { seenFrom } from './sizes.ts';

/** The lamp, at the upper left, as in `gl/wool.ts`. */
const LAMP = [-0.4774, -0.6493, 0.592] as const;
/** Directions that yarn is kept for. Its light side is always the one towards the lamp. */
export const WAYS = 32;
/** Room for the loose fibres on both sides, in thicknesses. */
export const DOWN = 1.7;
/** The longest piece that is ever cut from it, in thicknesses. */
export const LONGEST = 5;

/** Pixels until the picture starts over. */
export const period = (thick: number): number => LONG * thick;

/**
 * A length of straight yarn that lies in one direction, from the same fibres and in the same light as `gl/wool.ts`, so that
 * yarn drawn with a brush is the same yarn.
 */
export function strip(
  thick: number,
  way: number,
  tone: Rgb,
  dark: boolean,
  /** Another colour for one of its plies. */
  ply: Rgb | null = null,
): HTMLCanvasElement {
  const [w, h] = [Math.ceil(period(thick) + LONGEST * thick + 2), Math.ceil(thick * DOWN)];
  const [canvas, g] = paper(w, h);
  const image = new ImageData(w, h);
  const { data } = image;
  const { data: spun, find } = seenFrom(thick);
  const angle = (way / WAYS) * Math.PI * 2;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  /** How much its side, its length and its top look at the lamp. */
  const [side, on, top] = [-sin * LAMP[0] + cos * LAMP[1], cos * LAMP[0] + sin * LAMP[1], LAMP[2]];
  const glow = (dark ? 0.98 : 1.1) * 255;
  const deeper = (one: Rgb) => one.map((value) => 0.55 * Math.log(Math.max(0.02, value)));
  const [own, other] = [deeper(tone), ply && deeper(ply)];
  for (let y = 0, o = 0; y < h; y++) {
    const across = (y + 0.5 - h / 2) / (thick / 2);
    const stands = Math.abs(across) > 1.02;
    const beside = 0.45 + 0.5 * side * Math.sign(across);
    for (let x = 0; x < w; x++, o += 4) {
      const at = find((x + 0.5) / thick, across);
      const [leanS, leanT] = [(spun[at] as number) / 127.5 - 1, (spun[at + 1] as number) / 127.5 - 1];
      const leanN = Math.sqrt(Math.max(0.04, 1 - leanS * leanS - leanT * leanT));
      const lamp = Math.max(0, (leanS * side + leanT * on + leanN * top + 0.4) / 1.4);
      const light = stands ? beside : ((spun[at + 2] as number) / 200) * (0.26 + 1.04 * lamp);
      const shade = 1 - Math.min(1, light);
      const [dye, depth] = ply && other && first((x + 0.5) / thick, across) ? [ply, other] : [tone, own];
      for (let n = 0; n < 3; n++)
        data[o + n] = (dye[n] as number) * light * (1 + shade * (depth[n] as number)) * glow;
      data[o + 3] = Math.min(255, (spun[at + 3] as number) * (stands ? 1.8 : 1));
    }
  }
  g.putImageData(image, 0, 0);
  return canvas;
}
