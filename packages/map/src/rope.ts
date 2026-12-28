import type { Ball } from './ball.ts';
import { EYE } from './camera.ts';
import { type Coil, lies, TURN } from './coil.ts';
import { K, type Path, type Strands } from './strands.ts';
import { size as far, long, type Point, plus, soft } from './vector.ts';

/** Strands in a row that make up the one long yarn. Neighbours share the point where they meet. */
export const PARTS = 15;
const POINTS = PARTS * (K - 1) + 1;
/** By what angle the yarn is in the air between the ball and the table, and how much of it is still seen on the ball. */
export const LIFT = 1.3;
const HELD = 0.5;
/** Places it is worked out at: before the coil, on it, in the air and on the ball. */
const FINE = [44, 330, 40, 10] as const;
const ALL = FINE.reduce((sum, n) => sum + n, 1);

/** Everything the yarn depends on. `head` is the angle up to which it lies, `loose` is 1 while its end is out of sight. */
export type Lay = {
  x: number;
  y: number;
  size: number;
  thick: number;
  coil: Coil;
  head: number;
  loose: number;
  from: Point;
};

/** How high the table is, seen from the middle of the ball. */
export const table = (size: number): number => -0.5 * size;

/**
 * The one long yarn: from its free end round and round over the table, up through the air and on to the ball. A place on
 * it is an angle: 0 where the coil begins, `head` where it is being laid, below 0 on the way to the free end.
 */
export function createRope(strands: Strands, ball: Ball) {
  const slots = Array.from({ length: PARTS }, () => strands.add());
  const fine = new Float64Array(ALL * 3);
  const length = new Float64Array(ALL);
  const path: Path = new Float32Array(K * 3);
  const along = new Float32Array(K);
  let lay: Lay | null = null;
  let whole = 0;

  /** On the table. A coil that has no room yet lies packed around the ball, and slackens when the ball gets smaller. */
  const flat = ({ coil, size, thick, head }: Lay, c: number): Point => {
    const [x, y] = lies(coil, c);
    const at = Math.hypot(x, y) || 1;
    const packed =
      (size * 1.04 + thick * (0.9 + (1.02 * Math.max(0, head - c)) / TURN)) * (1 + size / 2 / EYE);
    const more = packed - at;
    const by = (at + 0.5 * (more + Math.sqrt(more * more + thick * thick))) / at;
    // What is laid later lies a little higher.
    return [x * by, y * by, table(size) + (thick * 0.4 * c) / TURN];
  };
  const bent = (a: Point, da: Point, b: Point, db: Point, t: number): Point => {
    const s = 1 - t;
    const [p, q, m, n] = [s * s * (1 + 2 * t), s * s * t, t * t * (3 - 2 * t), -t * t * s];
    return plus(plus(plus(long(a, far(a) * p), da, q), b, m), db, n);
  };
  const slope = (one: Lay, c: number): Point => {
    const [a, b] = [flat(one, c - 0.02), flat(one, c + 0.02)];
    return [(b[0] - a[0]) / 0.04, (b[1] - a[1]) / 0.04, 0];
  };
  const place = (one: Lay, c: number): Point => {
    const { head, size, thick, from } = one;
    if (c < 0) {
      const to = flat(one, 0);
      const start: Point = [from[0] - one.x, from[1] - one.y, to[2]];
      const wide = Math.hypot(to[0] - start[0], to[1] - start[1]);
      const down = long(slope(one, 0), wide * 0.9);
      return bent(start, [wide * 1.1, wide * 0.16, 0], to, down, 1 + c);
    }
    if (c <= head) return flat(one, c);
    const { foot, on } = ball.end();
    const t = (c - head) / LIFT;
    if (t <= 1) {
      const p = bent(
        flat(one, head),
        long(slope(one, head), far(slope(one, head)) * LIFT),
        long(foot, size),
        long(on, size * LIFT),
        t,
      );
      return long(p, Math.max(far(p), size * 1.005));
    }
    // The last bit goes on round the ball and dives, so that it is seen to come out of the wool and not to end on it.
    const more = (t - 1) * LIFT;
    return long(
      plus(foot, on, Math.tan(Math.min(1, more))),
      Math.max(size * 0.3, size - thick * 3.4 * soft(0, HELD, more)),
    );
  };

  return {
    slots,
    /** The yarn as it is from now on. */
    lay(next: Lay) {
      lay = next;
    },
    /** Where a place of the yarn is. */
    at(c: number): Point {
      if (!lay) return [0, 0, 0];
      const [x, y, z] = place(lay, c);
      return [x + lay.x, y + lay.y, z];
    },
    /** How much of it can be seen, in pixels. */
    whole: () => whole,
    /** Hands the yarn to its strands. `still` puts it there, otherwise it takes along what a tug has done to it. */
    pose(still: boolean) {
      if (!lay) return;
      const [tail, coil, air, held] = FINE;
      const { head, loose } = lay;
      let i = 0;
      const put = (c: number) => {
        const p = place(lay as Lay, c);
        fine.set(p, i * 3);
        if (i) {
          const j = i * 3;
          const [dx, dy, dz] = [0, 1, 2].map((n) => (fine[j + n] as number) - (fine[j + n - 3] as number));
          length[i] = (length[i - 1] as number) + Math.hypot(dx as number, dy as number, dz as number);
        }
        i++;
      };
      for (let n = 0; n < tail; n++) put(-loose * (1 - n / tail));
      for (let n = 0; n < coil; n++) put((head * n) / coil);
      for (let n = 0; n < air; n++) put(head + (LIFT * n) / air);
      for (let n = 0; n <= held; n++) put(head + LIFT + (HELD * n) / held);
      whole = length[ALL - 1] as number;
      // Points at even distances, or the yarn would be twisted tighter where they lie close.
      i = 0;
      for (let part = 0; part < PARTS; part++) {
        for (let k = 0; k < K; k++) {
          const at = (whole * (part * (K - 1) + k)) / (POINTS - 1);
          if (!k && part) i = Math.max(0, i - 1);
          while (i < ALL - 2 && (length[i + 1] as number) < at) i++;
          const [a, b] = [length[i] as number, length[i + 1] as number];
          const t = Math.min(1, (at - a) / (b - a || 1));
          for (let n = 0; n < 3; n++) {
            const from = fine[i * 3 + n] as number;
            path[k * 3 + n] = from + ((fine[i * 3 + 3 + n] as number) - from) * t;
          }
          path[k * 3] = (path[k * 3] as number) + lay.x;
          path[k * 3 + 1] = (path[k * 3 + 1] as number) + lay.y;
          along[k] = at;
        }
        const slot = slots[part] as number;
        if (still) {
          strands.lay(slot, path);
          strands.settle(slot);
        } else strands.carry(slot, path);
        strands.measure(slot, along);
      }
    },
  };
}

export type Rope = ReturnType<typeof createRope>;
