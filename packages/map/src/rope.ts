import type { Ball } from './ball.ts';
import { EYE } from './camera.ts';
import { type Coil, lies, TURN } from './coil.ts';
import { find, read } from './measure.ts';
import type { Ripple } from './ripple.ts';
import { K, type Path, type Strands } from './strands.ts';
import { bent, size as far, long, mix, type Point, plus, soft } from './vector.ts';

/** Strands in a row that make up the one long yarn. Neighbours share the point where they meet. */
const PARTS = 15;
const POINTS = PARTS * (K - 1) + 1;
/** By what angle the yarn is in the air between the ball and the table, and how much of it is still seen on the ball. */
export const LIFT = 1.3;
const HELD = 0.6;
/** Places it is worked out at: on the table, in the air and on the ball. */
const [TABLE, AIR, WOOL] = [330, 40, 10];
const ALL = TABLE + AIR + WOOL + 1;

/** Everything the yarn depends on. `fed` pixels of it lie on the table, `hung` is 1 while its end is still held at `from`. */
export type Lay = {
  x: number;
  y: number;
  size: number;
  thick: number;
  coil: Coil;
  fed: number;
  hung: number;
  from: Point;
};

/** How high the table is, seen from the middle of the ball. */
export const table = (size: number): number => -0.5 * size;

/**
 * The one long yarn. The ball feeds it: it comes down in one place and is pushed on along its way round the ball, and
 * everything on it goes along. A place on it is counted in pixels from its free end.
 */
export function createRope(strands: Strands, ball: Ball, ripple: Ripple) {
  const slots = Array.from({ length: PARTS }, () => strands.add());
  /** The way on the table, outwards from the ball, and how long it is up to each point. */
  const way = new Float64Array((TABLE + 1) * 2);
  const laid = new Float64Array(TABLE + 1);
  /** The yarn itself, from its free end to the ball. */
  const fine = new Float64Array(ALL * 3);
  const length = new Float64Array(ALL);
  const path: Path = new Float32Array(K * 3);
  const run = new Float32Array(K);
  let lay: Lay | null = null;
  /** The angle between two points of the way, and the one the free end has come to. */
  let [step, reached] = [1, 0];

  /** Moves a place on the table out from under the ball, so many thicknesses of the yarn away from it. */
  const clear = ([x, y]: [number, number], size: number, thick: number, off: number): [number, number] => {
    const at = Math.hypot(x, y) || 1;
    const more = (size * 1.04 + thick * off) * (1 + size / 2 / EYE) - at;
    const by = (at + 0.5 * (more + Math.sqrt(more * more + thick * thick))) / at;
    return [x * by, y * by];
  };
  /** What has no room yet lies packed around the ball, and slackens when the ball gets smaller. */
  const flat = ({ coil, size, thick }: Lay, w: number): [number, number] => {
    return clear(lies(coil, w), size, thick, 0.9 + (1.3 * w) / TURN);
  };
  /** A point of the way, `at` steps from the ball. */
  const spot = (at: number): [number, number] => [read(way, 2, 0, at), read(way, 2, 1, at)];

  return {
    slots,
    /** The yarn as it is from now on. */
    lay(next: Lay) {
      lay = next;
      const { coil, size, thick, fed, hung, x, y, from } = next;
      step = (coil.turns * TURN * 1.04) / TABLE;
      for (let i = 0; i <= TABLE; i++) {
        const [px, py] = flat(next, i * step);
        way[i * 2] = px;
        way[i * 2 + 1] = py;
        laid[i] = i
          ? (laid[i - 1] as number) +
            Math.hypot(px - (way[i * 2 - 2] as number), py - (way[i * 2 - 1] as number))
          : 0;
      }
      const end = find(laid, TABLE + 1, fed);
      reached = end * step;
      const deep = table(size);
      let i = 0;
      const put = (p: Point) => {
        fine.set(p, i * 3);
        if (i) {
          const j = i * 3;
          const dx = p[0] - (fine[j - 3] as number);
          const dy = p[1] - (fine[j - 2] as number);
          length[i] = (length[i - 1] as number) + Math.hypot(dx, dy, p[2] - (fine[j - 1] as number));
        }
        i++;
      };
      const [tx, ty] = spot(0);
      const [ux, uy] = spot(1);
      /** The direction in which it goes on, there where it comes down. */
      const out = long([ux - tx, uy - ty, 0], 1);
      const start: Point = [from[0] - x, from[1] - y, deep];
      const wide = Math.hypot(tx - start[0], ty - start[1]);
      for (let n = 0; n < TABLE; n++) {
        const share = n / TABLE;
        const [px, py] = spot(end * (1 - share));
        // What is laid later lies a little higher.
        const p: Point = [px, py, deep + (thick * 0.4 * (end * share * step)) / TURN];
        if (!hung) put(p);
        else {
          // Until somebody scans, its end is held behind the address. From there it swings into its place.
          const held = bent(
            start,
            [wide * 1.1, wide * 0.16, 0],
            [tx, ty, deep],
            long(out, -wide * 0.9),
            share,
          );
          const [mx, my, mz] = mix(p, held, hung);
          // Where it comes down it is clear already, and pushed once more it would have a kink there.
          const [cx, cy] = clear([mx, my], size, thick, 0.9);
          const free = soft(0.7, 1, share);
          put([cx + (mx - cx) * free, cy + (my - cy) * free, mz]);
        }
      }
      const { foot, on } = ball.end();
      const [down, slope] = [
        fine.subarray((TABLE - 1) * 3, TABLE * 3),
        long(out, -Math.hypot(tx, ty) * LIFT),
      ];
      const last: Point = [tx, ty, Math.max(deep, down[2] as number)];
      for (let n = 0; n < AIR; n++) {
        const p = bent(last, slope, long(foot, size), long(on, size * LIFT), n / AIR);
        put(long(p, Math.max(far(p), size * 1.005)));
      }
      // The last bit goes on round the ball in the place of its outermost winding, and sinks into it bit by bit.
      for (let n = 0; n <= WOOL; n++) {
        const more = (HELD * n) / WOOL;
        const dives = size * 1.005 - thick * (0.55 * soft(0, 0.25, more) + 0.9 * soft(0.2, HELD, more));
        put(long(plus(foot, on, Math.tan(more)), dives));
      }
      ripple.bend(fine, length);
    },
    /** Where the yarn is, so many pixels from its free end. */
    at(m: number): Point {
      const i = find(length, ALL, m);
      return [read(fine, 3, 0, i) + (lay?.x ?? 0), read(fine, 3, 1, i) + (lay?.y ?? 0), read(fine, 3, 2, i)];
    },
    /** By what angle the free end has gone round. */
    reached: () => reached,
    /** The place on the table at an angle, the way the yarn is pushed on there, and how far that is from its free end. */
    beside(w: number): { x: number; y: number; heading: [number, number]; m: number } {
      const at = Math.min(w, reached) / (step || 1);
      const [[x, y], [ax, ay], [bx, by]] = [spot(at), spot(at - 0.5), spot(at + 0.5)];
      const wide = Math.hypot(bx - ax, by - ay) || 1;
      const m = Math.max(0, (length[TABLE] as number) - read(laid, 1, 0, at));
      const [dx, dy] = ripple.at(m / (length[ALL - 1] || 1));
      return {
        x: x + dx + (lay?.x ?? 0),
        y: y + dy + (lay?.y ?? 0),
        heading: [(bx - ax) / wide, (by - ay) / wide],
        m,
      };
    },
    /** Gives it a push so many pixels from its free end. */
    push: (m: number, x: number, y: number) => ripple.push(m / (length[ALL - 1] || 1), x, y),
    /** How much of it lies on the table, and how much can be seen in all. In pixels. */
    fed: () => length[TABLE] as number,
    whole: () => length[ALL - 1] as number,
    /** Hands the yarn to its strands. `still` puts it there, otherwise it takes along what a tug has done to it. */
    pose(still: boolean) {
      if (!lay) return;
      const whole = length[ALL - 1] as number;
      // Points at even distances, or the yarn would be twisted tighter where they lie close.
      let i = 0;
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
          run[k] = at;
        }
        const slot = slots[part] as number;
        if (still) {
          strands.lay(slot, path);
          strands.settle(slot);
        } else strands.carry(slot, path);
        strands.measure(slot, run);
      }
    },
  };
}

export type Rope = ReturnType<typeof createRope>;
