import { between, K, type Path, step } from './bow.ts';
import type { Core, Point } from './unwind.ts';
import { long, plus } from './vector.ts';

/** Pieces of the leash in the air, and those that still lie on the ball. */
const PARTS = 24;
const HELD = 3;
const row = new Float64Array((PARTS + HELD + 1) * 3);
const along = new Float64Array(PARTS + HELD + 1);

/**
 * The running end: from where it leaves the ball, over the table, to somewhere under the glass. It hangs in a wave when
 * nobody pulls, and is nearly straight while the ball comes apart. `quick` is how fast it runs.
 */
export function leash(
  path: Path,
  { x, y, r }: Core,
  foot: Point,
  away: Point,
  thick: number,
  h: number,
  narrow: boolean,
  quick: number,
): Path {
  const loose = 1 / (1 + quick * 0.7);
  const from: Point = [-90, narrow ? y + r * 0.5 : h * (0.74 - 0.05 * loose), 0];
  const to = plus([x, y, 0], foot, r);
  const span = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const one = plus(from, [1, 0, 0], span * 0.36);
  const second: Point = [one[0], one[1] + h * (0.02 + 0.13 * loose), r * 0.1];
  const third = plus(to, away, span * 0.34);
  for (let k = 0; k <= PARTS; k++) {
    const t = k / PARTS;
    const s = 1 - t;
    const [a, b, c, d] = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t];
    for (const axis of [0, 1, 2] as const)
      row[k * 3 + axis] = from[axis] * a + second[axis] * b + third[axis] * c + to[axis] * d;
  }
  // The last bit goes on around the ball and dives, so that it is seen to come out of the wool and not to end on it.
  for (let n = 1; n <= HELD; n++)
    row.set(plus([x, y, 0], long(plus(foot, away, -0.08 * n), r - thick * 0.1 * n * n), 1), (PARTS + n) * 3);
  // Points at even distances, or the yarn would be twisted tighter where they lie close.
  let whole = 0;
  for (let k = 1; k <= PARTS + HELD; k++) {
    whole += step(row, k);
    along[k] = whole;
  }
  let i = 0;
  for (let k = 0; k < K; k++) {
    const at = (whole * k) / (K - 1);
    while (i < PARTS + HELD - 1 && (along[i + 1] as number) < at) i++;
    const [a, b] = [along[i] as number, along[i + 1] as number];
    between(path, k, row, i, Math.min(1, (at - a) / (b - a || 1)));
  }
  return path;
}
