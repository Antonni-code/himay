import { DYES } from './dye.ts';
import { clamp, rnd, TAU, type V3 } from './vec.ts';

/** How thick yarn is, and how far apart two layers of it lie on a ball: it sinks between the threads under it. */
export const YARN = 0.27;
export const STEP = 0.055;
/** How large the ball is that a page starts as, and the ball of the heaviest company. */
export const [BIG, MOST, LEAST] = [10, 7, 2.8];

/** How a ball is wound: in bands, each some threads side by side that go round it the same way. */
export type Winding = {
  most: number;
  threads: number;
  poles: V3[];
  /** Eight numbers for every single round: its pole, how far off the middle it lies, its dye, its light, red or not, its number. */
  rounds: Float32Array;
  count: number;
};

/**
 * A ball of radius `most`. Its layers lie so that it can be taken down to any size: what is on top comes off first. After
 * `raw` bands of its own wool come `dyed` ones in the colours of the others, in the order in which they get theirs.
 */
export function wind(most: number, threads: number, seed: number, raw = 0, dyed = 0): Winding {
  const bands = Math.ceil((most - 0.6) / STEP);
  const rounds = new Float32Array(bands * threads * 8);
  const poles: V3[] = [];
  for (let band = 0; band < bands; band++) {
    // Spread evenly over the ball, or parts of it would look hollow.
    const [t, y] = [
      ((seed * 0.37 + band * 0.7548776662) % 1) * TAU,
      ((seed * 0.61 + band * 0.569840291) % 1) * 2 - 1,
    ];
    const wide = Math.sqrt(1 - y * y);
    const pole: V3 = [Math.cos(t) * wide, y, Math.sin(t) * wide];
    poles.push(pole);
    const lean = (rnd(seed + band * 1.7) - 0.5) * 0.36;
    const dye = band >= raw && band < raw + dyed ? (band - raw) % DYES : -1;
    for (let n = 0; n < threads; n++) {
      const light = 0.9 + 0.2 * rnd(seed + band * 7 + n);
      rounds.set(
        [...pole, lean, dye, light, band % 7 === 2 ? 1 : 0, band * threads + n],
        (band * threads + n) * 8,
      );
    }
  }
  return { most, threads, poles, rounds, count: bands * threads };
}

/** How many rounds have to come off until a ball has this size. */
export const goneAt = ({ most, threads }: Winding, r: number) => (Math.max(0, most - r) / STEP) * threads;

/** Only the outer rounds are ever seen: which to draw, as the first one and how many. */
export function shown({ threads, count }: Winding, r: number, gone: number): [from: number, many: number] {
  const from = Math.min(count, Math.floor(gone / threads) * threads);
  const cover = clamp((threads * 1.01 * YARN) / r, 0.05, 0.9);
  const bands = Math.ceil(Math.log(0.0012) / Math.log(1 - cover));
  return [from, Math.min(count - from, bands * threads)];
}

/** Heavier is larger, on the same scale for everybody and for every page. */
export const sizeOf = (bytes: number) =>
  LEAST + (MOST - LEAST) * clamp(Math.log1p(bytes / 2048) / Math.log1p(2000)) ** 0.9;

/** Bands of its own wool that hold the ball of the page together, and those with everybody's yarn under them. */
const [RAW, DYED] = [4, 36];
export const SITE = wind(BIG, 6, 3, RAW, DYED);
/** The way every company winds its own. */
export const COMPANY = wind(MOST, 5, 4.9);

/** The nearest size below `r` at which the yarn on top has this dye, so whoever comes next finds theirs there. */
export function readyFor(dye: number, r: number): number {
  const gone = Math.max(RAW, Math.ceil((BIG - r) / STEP - 1e-6));
  const more = (((dye - gone + RAW) % DYES) + DYES) % DYES;
  return gone + more < RAW + DYED ? BIG - (gone + more) * STEP : r;
}
