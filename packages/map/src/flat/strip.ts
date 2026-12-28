import type { Rgb } from '../gl/painter.ts';
import { paper } from './paper.ts';

/** Turns of the two plies for every thickness of yarn, and how many of them are kept before the picture starts over. */
const TWIST = 0.62;
const TURNS = 6;
/** The lamp, at the upper left, as in `gl/wool.ts`. */
const LAMP = [-0.4774, -0.6493, 0.592] as const;
/** Directions that yarn is kept for. Its light side is always the one towards the lamp. */
export const WAYS = 32;
/** Room for the down on both sides, in thicknesses. */
export const DOWN = 1.42;
/** The longest piece that is ever cut from it, in thicknesses. */
export const LONGEST = 5;

const soft = (from: number, to: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
const hash = (a: number, b: number) => {
  const sum = Math.sin(a * 12.99 + b * 78.23) * 43758.5;
  return sum - Math.floor(sum);
};

/** Pixels until the picture starts over. */
export const period = (thick: number): number => (TURNS / TWIST) * thick;

/** What does not depend on where the light comes from: plies and fibres that take light away, and how much covers. */
type Grain = { w: number; h: number; twist: Float32Array; cover: Uint8ClampedArray };
const grains = new Map<number, Grain>();
function grainOf(thick: number): Grain {
  const known = grains.get(thick);
  if (known) return known;
  const [w, h] = [Math.ceil(period(thick) + LONGEST * thick + 2), Math.ceil(thick * DOWN)];
  const grain: Grain = { w, h, twist: new Float32Array(w * h), cover: new Uint8ClampedArray(w * h) };
  const detail = soft(2, 6, thick);
  const hairy = 0.5 * soft(7, 12, thick);
  /** Single fibres that stand off the yarn, `many` in every thickness of it. They lean, and get finer towards their tip. */
  const down = (along: number, across: number, many: number, lean: number) => {
    const out = Math.abs(across) - 1;
    const strand = along * many + Math.sign(across) * out * lean;
    const reach = hash(Math.floor(strand) + many, Math.sign(across)) * 0.6 - 0.18;
    if (out >= reach) return 0;
    const left = 1 - Math.max(0, out) / reach;
    const half = Math.max(0.17 * left, (0.6 * many) / thick);
    return (1 - soft(0, half, Math.abs(strand - Math.floor(strand) - 0.5))) * left;
  };
  for (let y = 0, o = 0; y < h; y++) {
    const across = (y + 0.5 - h / 2) / (thick / 2);
    const [wide, side] = [Math.abs(across), Math.max(-1, Math.min(1, across))];
    const cover = Math.max(0, Math.min(1, ((1 - wide) * thick) / 2 + 0.5));
    for (let x = 0; x < w; x++, o++) {
      const along = ((x + 0.5) % period(thick)) / thick;
      const ply = Math.sqrt(Math.abs(Math.sin(Math.PI * (along * TWIST + side * 0.42))));
      const fibre = hash(Math.floor(along * 9 + side * 5), Math.floor(side * 6));
      grain.twist[o] = 1 + detail * ((0.56 + 0.5 * ply) * (0.92 + 0.16 * fibre) - 1);
      const hair =
        cover < 1 && hairy ? Math.max(down(along, across, 8, 3.2), down(along, across, 6, -4.1)) : 0;
      grain.cover[o] = Math.max(cover, hair * hairy) * 255;
    }
  }
  if (grains.size > 24) grains.clear();
  grains.set(thick, grain);
  return grain;
}

/**
 * A length of straight yarn that lies in one direction: two twisted plies, single fibres, light and down. It follows
 * `gl/yarn.ts` line by line, so that yarn drawn with a brush is the same yarn.
 */
export function strip(thick: number, way: number, tone: Rgb, dark: boolean): HTMLCanvasElement {
  const { w, h, twist, cover } = grainOf(thick);
  const [canvas, g] = paper(w, h);
  const image = new ImageData(w, h);
  const { data } = image;
  const angle = (way / WAYS) * Math.PI * 2;
  const [nx, ny] = [-Math.sin(angle), Math.cos(angle)];
  const detail = soft(2, 6, thick);
  const bright = (dark ? 0.92 : 1.12) * 255;
  const [red, green, blue] = tone;
  for (let y = 0, at = 0; y < h; y++) {
    const across = (y + 0.5 - h / 2) / (thick / 2);
    const side = Math.max(-1, Math.min(1, across));
    const round = Math.sqrt(1 - side * side);
    const long = 1 / Math.hypot(side, round + 0.05);
    const lamp = ((nx * LAMP[0] + ny * LAMP[1]) * side + LAMP[2] * (round + 0.05)) * long;
    const lit = Math.max(0, lamp) * 0.75 + 0.125 + 0.125 * (round + 0.05) * long;
    // The side of the yarn lies in its own shade. A fibre that stands off it does not.
    const body =
      Math.abs(across) > 1 ? 1 : (0.5 + 0.72 * lit) * (1 + detail * (0.34 * soft(0, 0.55, round) - 0.34));
    const down = (dark ? 0.2 : 0.12) * (1 - round) ** 2 * detail * 0.6;
    for (let x = 0; x < w; x++, at++) {
      const shade = body * (twist[at] as number);
      const warm = Math.min(1, shade);
      const o = at * 4;
      data[o] = red * (shade + down) * bright;
      data[o + 1] = green * ((0.93 + 0.07 * warm) * shade + down) * bright;
      data[o + 2] = blue * ((0.84 + 0.16 * warm) * shade + down) * bright;
      data[o + 3] = cover[at] as number;
    }
  }
  g.putImageData(image, 0, 0);
  return canvas;
}
