import {
  bands,
  depths,
  HIDES,
  KEPT,
  NOBODY,
  PART,
  pack,
  planned,
  ROW,
  shades,
  starts,
  type Weave,
} from './bands.ts';
import { asin, atan2, LAMP, TURN, wave } from './quick.ts';
import { seenFrom } from './sizes.ts';

/** Pixels of a square that a ball of `r` pixels fits in, with the loose fibres that stand off it. */
export const square = (r: number, wide: number): number => Math.ceil(r * (1 + wide * 0.45)) * 2 + 2;

/**
 * The ball of yarn, worked out pixel by pixel without a graphics card. It follows `gl/ball.ts` line by line, so both show
 * the same windings of the same fibres. The picture is a square with a ball of `r` pixels in its middle, `data` its rows
 * from one to before another.
 */
export function weave(
  data: Uint8ClampedArray,
  side: number,
  r: number,
  look: Weave,
  from = 0,
  to = side,
): void {
  const { dark, touch } = look;
  const { part, begin, wide } = look.ball;
  const count = pack(look);
  const [lx, ly, lz] = LAMP;
  const { data: spun, find, stray } = seenFrom(r * wide);
  const [tx, ty] = [touch.x, touch.y];
  const tz = Math.sqrt(Math.max(0, 1 - tx * tx - ty * ty));
  const [backR, backG, backB, glow] = dark ? [0.16, 0.18, 0.22, 250] : [0.05, 0.04, 0.03, 280];
  const { much } = touch;
  /** Light on the ball halfway between its bright and its dark side. On a dark table that one is darker. */
  const lit = dark ? 0.77 : 0.87;
  const furthest = (1 + wide * 0.45) ** 2;
  const plan = planned(side, r, count, much > 0.001 ? 0.07 : 0);

  for (let row = from, o = 0; row < to; row++) {
    const sy = (row + 0.5 - side / 2) / r;
    const lists = plan(row);
    for (let column = 0; column < side; column++, o += 4) {
      const sx = (column + 0.5 - side / 2) / r;
      const far = sx * sx + sy * sy;
      if (far >= furthest) {
        data[o + 3] = 0;
        continue;
      }
      // Beside the ball there are only the loose fibres of what goes over its outline.
      const beside = far >= 1;
      const out = beside ? 1 / Math.sqrt(far) : 1;
      let x = sx * out;
      let y = sy * out;
      let z = beside ? 0 : Math.sqrt(1 - far);
      let dent = 0;
      if (much > 0.001 && !beside) {
        const off = 2 - 2 * (x * tx + y * ty + z * tz);
        if (off < 0.5) {
          dent = much * Math.exp(-off * 11);
          const by = dent * 0.42;
          x += (tx - x) * by;
          y += (ty - y) * by;
          z += (tz - z) * by;
          const long = 1 / Math.sqrt(x * x + y * y + z * z);
          x *= long;
          y *= long;
          z *= long;
        }
      }
      const sun = x * lx + y * ly + z * lz;
      let deep = 1;
      let [veilR, veilG, veilB, veil] = [0, 0, 0, 0];
      for (let k = ((column / PART) | 0) * HIDES; ; k++) {
        const n = lists[k] as number;
        if (n === NOBODY) break;
        const b = n * ROW;
        const d = x * (bands[b] as number) + y * (bands[b + 1] as number) + z * (bands[b + 2] as number);
        if (d < (bands[b + 11] as number) || d > (bands[b + 12] as number)) continue;
        const own = bands[b + 13] as number;
        const around = atan2(
          x * (bands[b + 8] as number) + y * (bands[b + 9] as number) + z * (bands[b + 10] as number),
          x * (bands[b + 4] as number) + y * (bands[b + 5] as number) + z * (bands[b + 6] as number),
        );
        const threads = bands[b + 7] as number;
        // The yarn on the table goes on in the middle winding of the outermost band, so that one lies straight there.
        let [loosely, been] = [1, 0];
        if (n === 0) {
          been = ((around - begin) * (part < 0 ? -1 : 1)) / TURN;
          been -= Math.floor(been);
          const t = Math.min(1, Math.min(Math.abs(been - Math.abs(part)), 1 - been) * 10);
          loosely = t * t * (3 - 2 * t);
        }
        const wander = wave(around * 2 + own) * 0.012 + wave(around * 5 + own * 3) * 0.006;
        const lat = asin(d) - (bands[b + 3] as number) + wander * loosely;
        let place = lat / wide + threads * 0.5;
        // No hand lays them all alike: some lie closer, and some are thicker.
        place += 0.1 * wave(place * 2.4 + around * 3 + own * 7) * loosely;
        const winding = Math.floor(place);
        const across = (place - winding) * 2 - 1;
        if (n === 0 && part) {
          // The outermost band is being stripped, one winding a little after the other.
          been += Math.max(0, Math.min(threads, winding)) * wide * 0.42;
          been -= Math.floor(been);
          const left = Math.min(been - Math.abs(part), 1 - been);
          const cap = Math.max(0, Math.min(1, 1 - left / (wide * 0.08)));
          if (across * across >= 1 - cap * cap) continue;
        }
        const flat = Math.sqrt(Math.max(1e-6, 1 - d * d));
        const over = Math.max(-place, place - threads);
        // How much its side towards the pole looks at the lamp.
        const upper = ((bands[b + 20] as number) - d * sun) / flat;
        if (over >= 0 && !beside) {
          const which = place < 0 ? -1 : 1;
          if (over < 0.5 && veil < 0.95) {
            const loose = stray(find((around * flat) / wide + own * 5, which * (1 + over * 2))) * (1 - veil);
            const light = deep * (0.38 + 0.5 * Math.max(0, sun)) * loose;
            veilR += (bands[b + 17] as number) * light;
            veilG += (bands[b + 18] as number) * light;
            veilB += (bands[b + 19] as number) * light;
            veil += loose;
          }
          // Whatever lies further out throws its shade on what is under its edge, most of it away from the lamp.
          const away = 0.5 - 0.5 * which * upper;
          const t = Math.min(1, (over + 0.1) / (0.6 + 1.6 * away));
          const dim = 0.72 - 0.42 * away;
          deep *= dim + (1 - dim) * t * t * (3 - 2 * t);
          continue;
        }
        if (beside && over >= 0) continue;
        const red = bands[b + 17] as number;
        const green = bands[b + 18] as number;
        const blue = bands[b + 19] as number;
        if (beside) {
          const off = 1 + (2 * (Math.sqrt(far) - 1)) / wide;
          const at = atan2(sy, sx) / wide;
          const loose = Math.max(stray(find(at, off)), stray(find(at * 0.93 + 5, -off)));
          const light = (dark ? 0.25 : 0.55) + 0.6 * Math.max(0, sun);
          data[o] = red * light * glow;
          data[o + 1] = green * light * glow;
          data[o + 2] = blue * light * glow;
          data[o + 3] = loose * 255;
          break;
        }
        const along = (around * flat) / wide + (starts[n * KEPT + (winding & (KEPT - 1))] as number);
        const at = find(along, across);
        const leanS = (spun[at] as number) / 127.5 - 1;
        const leanT = (spun[at + 1] as number) / 127.5 - 1;
        const leanN = Math.sqrt(Math.max(0.04, 1 - leanS * leanS - leanT * leanT));
        const ahead =
          (x * (bands[b + 14] as number) + y * (bands[b + 15] as number) + z * (bands[b + 16] as number)) /
          flat;
        // The dent faces its own middle, and its floor lies in shade.
        const facing = dent ? sun + ((tx - x) * lx + (ty - y) * ly + (tz - z) * lz) * dent * 1.7 : sun;
        const lamp = Math.max(0, (leanS * upper + leanT * ahead + leanN * facing + 0.4) / 1.4);
        const spunLight = (spun[at + 2] as number) / 200;
        const worn = shades[n * KEPT + (winding & (KEPT - 1))] as number;
        const lies = 0.2 + 0.8 * deep * (1 - dent * 0.34);
        const light = spunLight * (0.26 + 1.04 * lamp) * (lit + (1.12 - lit) * sun) * lies * worn;
        const shade = 1 - Math.min(1, light);
        const rim = (1 - z) * (1 - z) * Math.sqrt(1 - z) * Math.max(0, x * 0.74 + y * 0.55 + z * 0.1);
        const edge = rim * spunLight;
        const full = (spun[at + 3] as number) / 255;
        const gap = 0.13 * (1 - full);
        // The loose fibres of its neighbours lie over it.
        const next = across < 0 ? 1 : -1;
        const fuzz =
          n < count - 1 ? stray(find((around * flat) / wide - next * 3.7 + own, across + 2 * next)) * 0.7 : 0;
        const bare = (1 - fuzz) * (1 - veil * 0.85);
        const haze = deep * (0.35 + 0.6 * Math.max(0, sun)) * fuzz * (1 - veil * 0.85);
        const t = n * 3;
        data[o] =
          ((red * light * (1 + shade * (depths[t] as number)) + backR * edge) * full * bare +
            red * (gap * bare + haze) +
            veilR * 0.85) *
          glow;
        data[o + 1] =
          ((green * light * (1 + shade * (depths[t + 1] as number)) + backG * edge) * full * bare +
            green * (gap * bare + haze) +
            veilG * 0.85) *
          glow;
        data[o + 2] =
          ((blue * light * (1 + shade * (depths[t + 2] as number)) + backB * edge) * full * bare +
            blue * (gap * bare + haze) +
            veilB * 0.85) *
          glow;
        data[o + 3] = Math.min(1, (1 - Math.sqrt(far)) * r + 0.3) * 255;
        break;
      }
    }
  }
}
