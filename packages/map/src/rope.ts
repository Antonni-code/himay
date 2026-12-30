import { REST } from './ball.ts';
import { type Coil, lies, TURN } from './coil.ts';
import { find, read } from './measure.ts';
import type { Ripple } from './ripple.ts';
import { type Stand, stand } from './roll.ts';
import { K, type Path, type Strands } from './strands.ts';
import { bent, size as far, long, mix, type Point, plus, soft } from './vector.ts';

/** Strands in a row that make up the one long yarn. Neighbours share the point where they meet. */
const PARTS = 15;
const POINTS = PARTS * (K - 1) + 1;
/** By what angle it goes on round the ball until it is the winding there, and how far down its end hangs when it starts to lie. */
const [JOINS, HANGS] = [0.7, 0.5];
/** Places on the table, in the air and on the ball. */
const [TABLE, AIR, WOOL] = [330, 40, 12];
const ALL = TABLE + AIR + WOOL + 1;
/** Where the yarn comes to a ball that nobody has pushed yet, in pixels from its middle or further out, and which way it runs there. */
const RESTS: Point = [8, 90, 0];
const LEAVES: Point = [0.985, -0.17, 0];
/** How high the middle of the ball is above the table, in radii. Yarn gives a little under its own weight. */
export const HIGH = 0.9;

/** Everything the yarn depends on. `out` pixels of it have been laid, `hung` is 1 while its end is still held at `from`. */
export type Lay = {
  x: number;
  y: number;
  size: number;
  /** The radius of a whole ball. */
  full: number;
  thick: number;
  coil: Coil;
  out: number;
  hung: number;
  from: Point;
  /** How high the table is. */
  table: number;
  /** How far away the eye is. */
  eye: number;
};

/**
 * The one long yarn. The ball rolls along inside the coil and lays it down: what lies on the table stays where it is, as real
 * yarn does. A place on it is counted in pixels from its free end.
 */
export function createRope(strands: Strands, ripple: Ripple) {
  const slots = Array.from({ length: PARTS }, () => strands.add());
  /** The way on the table, outwards from the ball, and how long it is up to each point. */
  const way = new Float64Array((TABLE + 1) * 2);
  const laid = new Float64Array(TABLE + 1);
  let known: Coil | null = null;
  /** The yarn itself, from its free end to the ball. */
  const fine = new Float64Array(ALL * 3);
  const length = new Float64Array(ALL);
  const path: Path = new Float32Array(K * 3);
  const run = new Float32Array(K);
  let lay: Lay | null = null;
  let ball: Stand & { z: number } = { x: 0, y: 0, z: 0, rolls: 0, leaves: REST };

  const pave = (coil: Coil) => {
    if (coil === known) return;
    known = coil;
    for (let i = 0; i <= TABLE; i++) {
      const [x, y] = lies(coil, (i * coil.turns * TURN) / TABLE);
      way[i * 2] = x;
      way[i * 2 + 1] = y;
      laid[i] = i
        ? (laid[i - 1] as number) + Math.hypot(x - (way[i * 2 - 2] as number), y - (way[i * 2 - 1] as number))
        : 0;
    }
  };
  /** A point of the way, `at` steps from its inner end. */
  const spot = (at: number): [number, number] => [read(way, 2, 0, at), read(way, 2, 1, at)];
  /** Moves a place on the table out from under the ball, so many thicknesses of the yarn away from it. */
  const clear = ([x, y]: [number, number], { size, thick, eye }: Lay, off: number): [number, number] => {
    const [dx, dy] = [x - ball.x, y - ball.y];
    const at = Math.hypot(dx, dy) || 1;
    // Under the flank of a ball that rolls there is room.
    const need = size * (1.04 - 0.56 * ball.rolls) + thick * off * (1 - ball.rolls);
    const more = need * (1 + ((size * HIGH) / eye) * (1 - ball.rolls)) - at;
    const by = (at + 0.5 * (more + Math.sqrt(more * more + thick * thick))) / at;
    return [ball.x + dx * by, ball.y + dy * by];
  };

  return {
    slots,
    /** The yarn as it is from now on. Says where the ball stands. */
    lay(next: Lay): Stand & { z: number } {
      lay = next;
      const { coil, size, full, thick, hung, x, y, from, table } = next;
      pave(coil);
      const step = (coil.turns * TURN) / TABLE;
      const end = find(laid, TABLE + 1, (laid[TABLE] as number) - next.out);
      /** Which way it runs towards the ball there. */
      const heads = (at: number): Point => {
        const [[ax, ay], [bx, by]] = [spot(Math.min(TABLE, at + 6)), spot(Math.max(0, at - 6))];
        return long([bx - ax, by - ay, 0], 1);
      };
      const flat = (at: number): Point => [...spot(at), 0];
      const down = mix(flat(end), RESTS, hung);
      const [hx, hy] = long(mix(heads(end), LEAVES, hung), 1);
      const z = table + size * HIGH;
      const road = { x: down[0], y: down[1], heading: [hx, hy] as const, left: end * step };
      ball = { ...stand(road, size, full, REST, hung), z };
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
      const off = 0.9 + 2 * hung;
      const [tx, ty] = clear([down[0], down[1]], next, off);
      const [ux, uy] = clear([down[0] - hx * 4, down[1] - hy * 4], next, off);
      const [ex, ey] = clear(spot(end), next, 0.9);
      const last: Point = [tx, ty, table];
      /** The direction in which it comes to the ball, there where it leaves the table. */
      const into = long([tx - ux, ty - uy, 0], 1);
      /** From a place on the table to there, in one bow. */
      const bow = (from: Point, way: Point, much: number, share: number): Point => {
        const apart = far(plus(last, from, -1));
        return bent(from, long(way, apart), last, long(into, apart * much), share);
      };
      const free: Point = [...spot(TABLE), table];
      const start: Point = [from[0] - x, from[1] - y, table];
      for (let n = 0; n < TABLE; n++) {
        const share = n / TABLE;
        const at = TABLE + (end - TABLE) * share;
        const [px, py] = clear(spot(at), next, 0.9 + (1.3 * (at - end) * step) / TURN);
        const p: Point = [px + (tx - ex) * share, py + (ty - ey) * share, table];
        // Until somebody scans, its end is held behind the address. From there it swings into its place.
        const held = mix(bow(free, heads(TABLE), 1, share), bow(start, [1, 0, 0], 0.7, share), hung);
        put(mix(p, held, soft(0, HANGS, hung)));
      }
      const { foot, on } = ball.leaves;
      const middle: Point = [ball.x, ball.y, z];
      /** Its middle lies on top of the ball by half its own thickness, and sinks by that much where it goes on in the winding. */
      const [over, sunk] = [size * 1.004 + thick * 0.5, size - thick * 1.15];
      const goal = plus(middle, long(foot, over), 1);
      const gap = far(plus(goal, last, -1));
      for (let n = 0; n < AIR; n++) {
        const p = plus(bent(last, long(into, gap * 0.8), goal, long(on, gap * 0.8), n / AIR), middle, -1);
        put(plus(middle, long(p, Math.max(far(p), over)), 1));
      }
      for (let n = 0; n <= WOOL; n++) {
        const more = n / WOOL;
        const high = over + (sunk - over) * soft(0, 1, more);
        put(plus(middle, long(plus(foot, on, Math.tan(JOINS * more)), high), 1));
      }
      ripple.bend(fine, length);
      return ball;
    },
    /** Where the yarn is, so many pixels from its free end. */
    at(m: number): Point {
      const i = find(length, ALL, m);
      return [read(fine, 3, 0, i) + (lay?.x ?? 0), read(fine, 3, 1, i) + (lay?.y ?? 0), read(fine, 3, 2, i)];
    },
    leaves: () => ball.leaves,
    /** Where it leaves the ball, in pixels from its free end. */
    foot: () => length[TABLE + AIR] as number,
    /** How much of it lies on the table, and how much can be seen in all. In pixels. */
    fed: () => length[TABLE] as number,
    whole: () => length[ALL - 1] as number,
    /** Hands the yarn to its strands. `still` puts it there, otherwise it takes along what a tug has done. */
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
