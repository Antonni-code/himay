/** Pixels of the picture for every thickness of the yarn, and how many thicknesses go by until it starts over. */
export const FINE = 64;
export const LONG = 16;
/** It shows the yarn and as much again beside it, for the fibres that stand off. In halves of its thickness. */
export const REACH = 2;

const TURN = Math.PI * 2;
/** Sines, looked up. A whole turn has so many steps, a multiple of the length of the picture. */
const STEPS = 4096;
const SINES = Float32Array.from({ length: STEPS }, (_, at) => Math.sin((at / STEPS) * TURN));
const sine = (at: number): number => SINES[at & (STEPS - 1)] as number;
const cosine = (at: number): number => SINES[(at + STEPS / 4) & (STEPS - 1)] as number;
/** From radians to those steps. */
const RAD = STEPS / TURN;
const [WIDE, HIGH, HALF] = [FINE * LONG, FINE * REACH, FINE / 2];
/** Three plies, how far they lie from the middle, how thick each one is, and how often they go round in one picture. */
const PLIES = 3;
export const [OFF, PLY, ROUNDS] = [0.45, 0.56, 4];
/** Whether the first of the plies is the one that is seen at a place of the yarn, both counted like in the picture. */
export function first(along: number, across: number): boolean {
  let [top, own] = [-9, -1];
  for (let ply = 0; ply < PLIES; ply++) {
    const turn = ((along / LONG) * ROUNDS + ply / PLIES) * TURN;
    const off = across - OFF * Math.cos(turn);
    const high = OFF * Math.sin(turn) + Math.sqrt(Math.max(0, PLY * PLY - off * off));
    if (Math.abs(off) < PLY && high > top) [top, own] = [high, ply];
  }
  return own === 0;
}
/** Fibres in every ply, and loose ones that stand off the yarn. */
const [MANY, LOOSE] = [70, 420];

/** The same numbers every time, so that everybody gets the same yarn. */
function dice(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The mean of a square around every place. The picture goes round along the yarn. */
function blurred(from: Float32Array, by: number): Float32Array {
  const [across, both] = [new Float32Array(from.length), new Float32Array(from.length)];
  const share = 1 / (by * 2 + 1);
  for (let y = 0; y < HIGH; y++) {
    let sum = 0;
    for (let x = -by; x <= by; x++) sum += from[y * WIDE + ((x + WIDE) % WIDE)] as number;
    for (let x = 0; x < WIDE; x++) {
      across[y * WIDE + x] = sum * share;
      sum +=
        (from[y * WIDE + ((x + by + 1) % WIDE)] as number) -
        (from[y * WIDE + ((x - by + WIDE) % WIDE)] as number);
    }
  }
  for (let x = 0; x < WIDE; x++) {
    let sum = 0;
    const at = (y: number) => across[Math.max(0, Math.min(HIGH - 1, y)) * WIDE + x] as number;
    for (let y = -by; y <= by; y++) sum += at(y);
    for (let y = 0; y < HIGH; y++) {
      both[y * WIDE + x] = sum * share;
      sum += at(y + by + 1) - at(y - by);
    }
  }
  return both;
}

/** A picture of straight yarn: which way each place looks, across and along, how bright it is, and how much it covers. */
export type Fibres = { data: Uint8ClampedArray<ArrayBuffer>; wide: number; high: number };

/**
 * Wool, spun fibre by fibre: three plies are twisted together, each of them out of single fibres, and some stand off. Both
 * drawings take their yarn from this one picture.
 */
export function spin(): Fibres {
  const next = dice(11);
  const size = WIDE * HIGH;
  const height = new Float32Array(size).fill(-1);
  const bright = new Float32Array(size);
  const cover = new Float32Array(size);
  /** One bit of a fibre: `y` across and `z` up, in halves of the thickness. */
  const dab = (x: number, y: number, z: number, thick: number, light: number) => {
    const middle = (y + REACH) * HALF - 0.5;
    const reach = thick * HALF;
    for (let row = Math.ceil(middle - reach); row <= middle + reach; row++) {
      if (row < 0 || row >= HIGH) continue;
      const off = (row - middle) / reach;
      const up = z + thick * Math.sqrt(Math.max(0, 1 - off * off));
      const at = row * WIDE + x;
      if (up <= (height[at] as number)) continue;
      height[at] = up;
      bright[at] = light * (1 - 0.3 * off * off);
      cover[at] = 1;
    }
  };
  // Every ply is full: under the fibres that are drawn there are more of them.
  for (let x = 0; x < WIDE; x++) {
    for (let ply = 0; ply < PLIES; ply++) {
      const turn = (x / WIDE) * TURN * ROUNDS + (ply / PLIES) * TURN;
      dab(x, OFF * Math.cos(turn), OFF * Math.sin(turn), PLY * 0.86, 0.8);
    }
  }
  const each = STEPS / WIDE;
  for (let ply = 0; ply < PLIES; ply++) {
    for (let n = 0; n < MANY; n++) {
      const start = ((n / MANY) * TURN + next() * 0.2) * RAD;
      const deep = PLY * (0.84 + 0.14 * next());
      const light = 0.78 + 0.34 * next();
      const thick = 0.03 + 0.025 * next();
      const [a, b] = [next() * STEPS, next() * STEPS];
      const [slow, quick, goes] = [
        3 + Math.floor(next() * 7),
        11 + Math.floor(next() * 17),
        1 + Math.floor(next() * 3),
      ];
      for (let x = 0; x < WIDE; x++) {
        const s = x * each;
        const turn = s * ROUNDS + (ply / PLIES) * STEPS;
        const own = start - s * goes + (0.34 * sine(s * slow + a) + 0.16 * sine(s * quick + b)) * RAD;
        const far = deep * (1 + 0.05 * sine(s * quick + a) + 0.03 * sine(s * (quick * 3 + 1) + b));
        const z = OFF * sine(turn) + far * sine(own);
        if (z > 0) dab(x, OFF * cosine(turn) + far * cosine(own), z, thick, light);
      }
    }
  }
  const body = blurred(height, 2);
  const round = blurred(height, 7);
  // Loose fibres. They begin in the yarn, bow out of it, and get finer towards their tip.
  const veil = new Float32Array(size);
  for (let n = 0; n < LOOSE; n++) {
    const [from, long] = [next() * WIDE, (0.4 + 1.3 * next()) * FINE * (next() < 0.5 ? -1 : 1)];
    const [side, curl] = [next() * Math.PI, (next() - 0.5) * 2.8];
    const [tall, bow, wave] = [0.08 + 0.75 * next() ** 3, next(), next() * TURN];
    const steps = Math.ceil(Math.abs(long) * 1.6);
    for (let i = 0; i < steps; i++) {
      const t = i / steps;
      const angle = side + curl * t + 0.16 * Math.sin(t * 8 + wave);
      const far = 0.9 + tall * (bow > 0.45 ? Math.sin(Math.PI * t) : t ** 1.4);
      const y = far * Math.cos(angle);
      const row = (y + REACH) * HALF - 0.5;
      const column = ((Math.round(from + long * t) % WIDE) + WIDE) % WIDE;
      const much = (0.62 - 0.42 * t) * (0.55 + 0.45 * Math.sin(angle));
      for (let k = Math.floor(row); k <= Math.floor(row) + 1; k++) {
        if (k < 0 || k >= HIGH) continue;
        const at = k * WIDE + column;
        veil[at] = Math.max(veil[at] as number, much * (1 - Math.abs(row - k)));
      }
    }
  }
  const data = new Uint8ClampedArray(size * 4);
  for (let y = 0; y < HIGH; y++) {
    for (let x = 0; x < WIDE; x++) {
      const at = y * WIDE + x;
      const [left, right] = [y * WIDE + ((x + WIDE - 1) % WIDE), y * WIDE + ((x + 1) % WIDE)];
      const [above, under] = [Math.max(0, y - 1) * WIDE + x, Math.min(HIGH - 1, y + 1) * WIDE + x];
      const slope = (map: Float32Array, a: number, b: number) =>
        (((map[a] as number) - (map[b] as number)) * HALF) / 2;
      const nx = 0.55 * slope(round, left, right) + 0.45 * slope(body, left, right);
      const ny = 0.55 * slope(round, above, under) + 0.45 * slope(body, above, under);
      const long = Math.hypot(nx, ny, 1);
      // A fibre that lies deeper than what is around it gets less light.
      const sunk = (round[at] as number) - (height[at] as number);
      const wide = (round[at] as number) - (body[at] as number);
      const shade = Math.max(0.25, 1 - 1.1 * Math.max(0, sunk) - 1 * Math.max(0, wide));
      const loose = veil[at] as number;
      const here = cover[at] as number;
      const o = at * 4;
      data[o] = 127.5 + (127.5 * ny) / long;
      data[o + 1] = 127.5 + (127.5 * nx) / long;
      data[o + 2] = 200 * (here ? (bright[at] as number) * shade * (1 - loose * 0.5) + loose * 0.55 : 1);
      data[o + 3] = 255 * Math.max(here, loose);
    }
  }
  return { data, wide: WIDE, high: HIGH };
}
