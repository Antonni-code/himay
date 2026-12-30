import { type Ball, LAYERS } from '../ball.ts';
import type { Rgb } from '../gl/painter.ts';
import { cross, type Point } from '../vector.ts';

const TURN = Math.PI * 2;
/** The same lamp as on the graphics card, at the upper left. */
const LAMP = [-0.4774, -0.6493, 0.592] as const;
/** Colours that are kept for the windings of one band. Only the deepest band has more than these, and starts over. */
const KEPT = 64;
const ROW = 14;
/** Sines, looked up: there are millions of them in a second. */
const WAVES = Float32Array.from({ length: 1024 }, (_, at) => Math.sin((at / 1024) * TURN));
const wave = (angle: number) => WAVES[((angle * 162.97466) | 0) & 1023] as number;
/** To a hundred-thousandth, and three times as fast as the exact ones. */
function atan2(y: number, x: number): number {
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
function asin(x: number): number {
  const a = Math.abs(x);
  const rest = Math.sqrt(1 - a) * (1.5707288 + a * (-0.2121144 + a * (0.074261 - 0.0187293 * a)));
  return x < 0 ? rest - Math.PI / 2 : Math.PI / 2 - rest;
}
const chance = (a: number, b: number) => {
  const sum = Math.sin(a * 12.99 + b * 78.23) * 43758.5;
  return sum - Math.floor(sum);
};
const FIBRES = Float32Array.from({ length: 256 }, (_, at) => 0.92 + 0.16 * chance(at, 1));

/** Filled anew for every picture. */
const bands = new Float64Array(LAYERS * ROW);
const tones = new Float32Array(LAYERS * KEPT * 4);

/** The ball as it is now, in plain numbers, so that another thread can be told. */
export type Wound = ReturnType<Ball['front']> & { layers: ReturnType<Ball['layers']>; wide: number };
export const wound = (ball: Ball): Wound => ({ ...ball.front(), layers: ball.layers(), wide: ball.wide() });
export type Weave = {
  ball: Wound;
  yarn: Rgb;
  accent: Rgb;
  dark: boolean;
  /** The finger on the ball, in radii from its middle, and how deep it goes. */
  touch: { x: number; y: number; much: number };
};

/**
 * The ball of yarn, worked out pixel by pixel without a graphics card. It follows `gl/ball.ts` line by line, so both show
 * the same windings. The picture is a square with a ball of `r` pixels in its middle, `data` its rows from one to before
 * another.
 */
export function weave(
  data: Uint8ClampedArray,
  side: number,
  r: number,
  look: Weave,
  from = 0,
  to = side,
): void {
  const { ball, yarn, accent, dark, touch } = look;
  const { layers, part, begin, wide } = ball;
  const count = layers.length;
  const detail = Math.max(0, Math.min(1, (r * wide - 2) / 3));
  layers.forEach(({ index, u, pole, lean, threads }, n) => {
    const all = n === count - 1 ? 999 : threads;
    const half = (all * 0.5 + 1.7) * wide;
    const low = Math.sin(Math.max(-Math.PI / 2, lean - half));
    const high = Math.sin(Math.min(Math.PI / 2, lean + half));
    const own = ((index % 97) + 97) % 97;
    bands.set([...pole, lean, ...u, all, ...cross(pole, u), low, high, own], n * ROW);
    for (let at = 0; at < Math.min(all, KEPT); at++) {
      const which = own * 40 + at;
      const blue = chance(which, 5) >= 0.87;
      const light = blue ? 1 : 0.88 + 0.22 * chance(which, 3);
      const wool = blue ? accent : yarn;
      tones.set(
        [wool[0] * light, wool[1] * light, wool[2] * light, chance(which, 2) * 9],
        (n * KEPT + at) * 4,
      );
    }
  });
  const tip: Point = [touch.x, touch.y, Math.sqrt(Math.max(0, 1 - touch.x ** 2 - touch.y ** 2))];
  const [backR, backG, backB, glow] = dark ? [0.2, 0.22, 0.27, 235] : [0.05, 0.04, 0.03, 286];
  const [tx, ty, tz] = tip;
  const [lx, ly, lz] = LAMP;
  const much = touch.much;
  const down = dark ? 0.2 : 0.12;
  const middle = side / 2;

  for (let row = from, o = 0; row < to; row++) {
    const sy = (row + 0.5 - middle) / r;
    for (let column = 0; column < side; column++, o += 4) {
      const sx = (column + 0.5 - middle) / r;
      const far = sx * sx + sy * sy;
      if (far >= 1) {
        data[o + 3] = 0;
        continue;
      }
      let x = sx;
      let y = sy;
      let z = Math.sqrt(1 - far);
      let dent = 0;
      if (much > 0.001) {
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
      let deep = 1;
      for (let n = 0; n < count; n++) {
        const b = n * ROW;
        const px = bands[b] as number;
        const py = bands[b + 1] as number;
        const pz = bands[b + 2] as number;
        const d = x * px + y * py + z * pz;
        if (d < (bands[b + 11] as number) || d > (bands[b + 12] as number)) continue;
        const own = bands[b + 13] as number;
        const around = atan2(
          x * (bands[b + 8] as number) + y * (bands[b + 9] as number) + z * (bands[b + 10] as number),
          x * (bands[b + 4] as number) + y * (bands[b + 5] as number) + z * (bands[b + 6] as number),
        );
        const lat =
          asin(d) -
          (bands[b + 3] as number) +
          wave(around * 2 + own) * 0.012 +
          wave(around * 5 + own * 3) * 0.005;
        const threads = bands[b + 7] as number;
        const place = lat / wide + threads * 0.5;
        const winding = Math.floor(place);
        const across = (place - winding) * 2 - 1;
        if (n === 0 && part) {
          // The outermost band is being stripped, one winding a little after the other.
          const held = Math.max(0, Math.min(threads, winding));
          let been = ((around - begin) * Math.sign(part)) / TURN + held * wide * 0.42;
          been -= Math.floor(been);
          const left = Math.min(been - Math.abs(part), 1 - been);
          const cap = Math.max(0, Math.min(1, 1 - left / (wide * 0.08)));
          if (across * across >= 1 - cap * cap) continue;
        }
        const over = Math.max(-place, place - threads);
        if (over >= 0) {
          // Whatever lies further out throws a little shade on what is under its edge.
          const t = Math.min(1, over / 1.6);
          deep *= 0.42 + 0.58 * t * t * (3 - 2 * t);
          continue;
        }
        const tone = (n * KEPT + (winding & (KEPT - 1))) * 4;
        const along = (around * Math.sqrt(1 - d * d)) / wide + (tones[tone + 3] as number);
        const round = Math.sqrt(1 - across * across);
        const up = across / Math.sqrt(Math.max(1e-6, 1 - d * d));
        const slope = dent * 1.7;
        const out = round + 0.12 - d * up - slope;
        const nx = x * out + px * up + tx * slope;
        const ny = y * out + py * up + ty * slope;
        const nz = z * out + pz * up + tz * slope;
        const long = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
        const lamp = Math.max(0, nx * lx + ny * ly + nz * lz) * long;
        const day = 0.5 + 0.5 * (x * lx + y * ly + z * lz);
        const t = Math.min(1, round / 0.55);
        const ply = Math.sqrt(Math.abs(wave(Math.PI * (along * 0.62 + across * 0.42))));
        const fibre = FIBRES[((along * 9 + across * 5) * 31 + ((across * 6) | 0) * 17) & 255] as number;
        const shade =
          (0.5 + 0.72 * (lamp * 0.75 + 0.125 + 0.125 * nz * long)) *
          (0.46 + 0.7 * day) *
          (0.34 + 0.66 * deep * (1 - dent * 0.34)) *
          (1 + detail * (0.34 * t * t * (3 - 2 * t) - 0.34)) *
          (1 + detail * ((0.56 + 0.5 * ply) * fibre - 1));
        const warm = Math.min(1, shade);
        const fuzz = down * (1 - round) * (1 - round) * detail * day;
        const rim = (1 - z) * (1 - z) * Math.sqrt(1 - z) * Math.max(0, x * 0.74 + y * 0.55 + z * 0.1);
        const edge = rim * (0.4 + 0.6 * round);
        data[o] = ((tones[tone] as number) * (shade + fuzz) + backR * edge) * glow;
        data[o + 1] =
          ((tones[tone + 1] as number) * ((0.93 + 0.07 * warm) * shade + fuzz) + backG * edge) * glow;
        data[o + 2] =
          ((tones[tone + 2] as number) * ((0.84 + 0.16 * warm) * shade + fuzz) + backB * edge) * glow;
        data[o + 3] = Math.min(1, (1 - Math.sqrt(far)) * r) * 255;
        break;
      }
    }
  }
}
