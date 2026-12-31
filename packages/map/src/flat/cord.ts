import { smooth } from '../course.ts';
import { first } from '../spun.ts';
import type { Strand } from '../strands.ts';
import type { Rgb } from '../types.ts';
import { norm, TAU, type V3 } from '../vec.ts';
import { YARN } from '../wind.ts';
import { seenFrom } from './sizes.ts';

const SUN = norm([-0.55, 0.62, 0.56]);
/** After so many thicknesses the picture of the fibres starts again. */
const LONG = 16;
/** Straight pieces of yarn are kept for so many directions, because the lamp stays where it is. */
const WAYS = 16;
/** How high a piece is, in thicknesses: some down stands off the yarn. */
const HIGH = 1.5;

type Strip = { canvas: HTMLCanvasElement; thick: number };
type Look = { tone: Rgb; red: Rgb | null; dim: number };

/**
 * Loose yarn on the flat table: short pieces of straight yarn, one after the other along its course. At most `most` new
 * ones are made for one picture. Until then those of another size are drawn larger or smaller.
 */
export function createCords(g: CanvasRenderingContext2D, most: number) {
  const strips = new Map<string, Strip>();
  /** The last one made for each direction and colour, and how many have been made for this picture. */
  const last = new Map<string, Strip>();
  let made = 0;
  // The wool is spun before anything moves.
  seenFrom(1);

  /** Straight yarn that runs one way over the table, `thick` pixels wide. */
  const strip = (thick: number, way: number, { tone, red, dim }: Look) => {
    const kind = `${way} ${tone} ${red !== null} ${Math.round(dim * 6)}`;
    const old = strips.get(`${thick} ${kind}`) ?? (made < most ? undefined : last.get(kind));
    if (old) return old;
    made++;
    if (strips.size > 900) strips.clear();
    const [wide, high] = [LONG * thick + 40, Math.ceil(thick * HIGH) + 2];
    const picture = new ImageData(wide, high);
    const { data: wool, find, stray } = seenFrom(thick);
    const [c, s] = [Math.cos((way / WAYS) * TAU), -Math.sin((way / WAYS) * TAU)];
    // The lamp, seen from yarn that runs to the right.
    const [along, across, up] = [SUN[0] * c + SUN[1] * s, SUN[0] * s - SUN[1] * c, SUN[2]];
    for (let y = 0, o = 0; y < high; y++) {
      const u = (y + 0.5 - high / 2) / (thick / 2);
      const [round, side] = [Math.sqrt(Math.max(0, 1 - u * u)), Math.max(-1, Math.min(1, u)) * 0.9];
      for (let x = 0; x < wide; x++, o += 4) {
        const at = find(x / thick, u);
        const [lx, ly] = [(wool[at] as number) / 127.5 - 1, (wool[at + 1] as number) / 127.5 - 1];
        const out = Math.sqrt(Math.max(0.04, 1 - lx * lx - ly * ly));
        const lit = (side * out + round * lx) * across + ly * along + (round * out - side * lx) * up;
        const day = Math.max(0, (lit + 0.34) / 1.34) ** 1.5;
        const shine = ((wool[at + 2] as number) * 0.005) ** 2 * (1.75 * day + 0.34) * (1 - dim * 0.5);
        const dyed = red && first(x / thick, u) ? red : tone;
        for (const n of [0, 1, 2] as const)
          picture.data[o + n] = 255 * Math.min(1, dyed[n] * shine + 0.006) ** (1 / 2.2);
        picture.data[o + 3] = 255 * (Math.abs(u) > 1.02 ? stray(at) * 0.8 : (wool[at + 3] as number) / 255);
      }
    }
    const canvas = Object.assign(document.createElement('canvas'), { width: wide, height: high });
    (canvas.getContext('2d') as CanvasRenderingContext2D).putImageData(picture, 0, 0);
    const strip = { canvas, thick };
    strips.set(`${thick} ${kind}`, strip);
    last.set(kind, strip);
    return strip;
  };

  return {
    /** Another picture begins. */
    begin() {
      made = 0;
    },
    draw({ points, slide }: Strand, see: (q: V3) => V3, look: Look) {
      const base = g.getTransform();
      const size = see(points[points.length >> 1] as V3)[2];
      const wide = 2 * YARN * size;
      const thick = Math.max(2, Math.round(wide * base.a));
      const all = smooth(points, 2).at(-1)?.[3] ?? 0;
      const many = Math.max(4, Math.min(220, Math.ceil((all * YARN * size) / Math.max(6, wide * 0.7))));
      const way = smooth(points, many).map(([x, y, z, run]) => [...see([x, y, z]), run / 2 + slide] as const);
      for (const [n, [x, y, , run]] of way.entries()) {
        const next = way[n + 1];
        if (!next) break;
        const [dx, dy] = [next[0] - x, next[1] - y];
        const far = Math.hypot(dx, dy);
        if (far < 0.01) continue;
        const [c, s] = [dx / far, dy / far];
        const turn = (Math.round((Math.atan2(dy, dx) / TAU) * WAYS) + WAYS) % WAYS;
        const { canvas: from, thick: has } = strip(thick, turn, look);
        const at = (((run % LONG) + LONG) % LONG) * has;
        const by = has / thick;
        const high = from.height / base.a / by;
        g.setTransform(
          base.a * c,
          base.a * s,
          -base.a * s,
          base.a * c,
          base.e + base.a * x,
          base.f + base.a * y,
        );
        g.drawImage(from, at, 0, far * base.a * by + 1, from.height, 0, -high / 2, far + 1 / base.a, high);
      }
      g.setTransform(base);
    },
    clear() {
      strips.clear();
      last.clear();
    },
  };
}
