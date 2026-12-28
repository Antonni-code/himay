import type { Ball } from './ball.ts';
import type { Strands } from './strands.ts';
import {
  type Core,
  type Curve,
  curve,
  K,
  lying,
  nearestOn,
  type Path,
  type Ring,
  sideOf,
  through,
  unwind,
  wound,
} from './unwind.ts';

/** Seconds a strand needs to come off the ball, or to get back on it. */
const PEEL = 1.5;

/** Where a strand goes: away from the ball, or to a place of its own on it. */
export type Way = Curve | Spot;
type Spot = { name: string; x: number; y: number };

/** The winding it was, where that was cut, the side it swings over, and how far it is on its way. */
type Strand = { rest: Ring | null; begin: number; over: 1 | -1; off: number; way: Way | null };

/** Takes strands off the ball and winds them up again. A strand is always somewhere on that way, never in two places. */
export function createReel(strands: Strands, ball: Ball) {
  const known: (Strand | undefined)[] = [];
  const path: Path = new Float32Array(K * 3);
  let core: Core = { x: 0, y: 0, r: 1 };
  let same = false;

  const pose = ({ way, off, rest, begin, over }: Strand): Path => {
    if (!way) return path;
    if ('name' in way) return wound(path, core, through(way.name, core, way));
    return off === 1 || !rest
      ? curve(path, way)
      : unwind(path, core, lying(rest, core.r, begin), over, way, off);
  };
  /** The ball gives one of its windings. That has no end until it is cut, nearest to where it goes. */
  const cut = (one: Strand, way: Curve) => {
    one.rest = ball.take();
    const { x, y } = core;
    one.begin = nearestOn(one.rest, [way.from[0] - x, way.from[1] - y, way.from[2]]);
    one.over = sideOf(one.rest, core, way.to);
  };

  return {
    /** The ball as it is from now on. */
    turn(next: Core) {
      same = next.x === core.x && next.y === core.y && next.r === core.r;
      core = next;
    },
    /** True for a strand that is where it belongs beside a ball that did not change: nothing to work out. */
    rests: (slot: number, out: boolean): boolean => {
      const off = known[slot]?.off ?? 0;
      return out ? same && off === 1 : !off;
    },
    /** A strand that nobody sees any more starts on the ball again. */
    forget(slot: number) {
      known[slot] = undefined;
    },
    /** How far a strand is on its way: 0 is wound, 1 is there. */
    off: (slot: number): number => known[slot]?.off ?? 0,
    /**
     * `way` is null for a strand that belongs on the ball. `seconds` is how long it has been moving since the last call,
     * 0 when the map was laid out anew, and null when nothing may travel. Returns true while it is on its way.
     */
    move(slot: number, way: Way | null, seconds: number | null): boolean {
      const one = known[slot] ?? { rest: null, begin: 0, over: 1, off: 0, way: null };
      known[slot] = one;
      const goal = way ? 1 : 0;
      const from = one.off;
      if (seconds === null) one.off = goal;
      else one.off += Math.max(-seconds / PEEL, Math.min(seconds / PEEL, goal - from));
      if (way && !('name' in way) && !one.rest) cut(one, way);
      if (way) one.way = way;
      if (!one.off) {
        if (one.rest && from) {
          ball.give();
          one.rest = null;
        }
        return one.off !== goal;
      }
      pose(one);
      if (seconds && from) strands.carry(slot, path);
      else strands.lay(slot, path);
      if (!from) strands.settle(slot);
      return one.off !== goal;
    },
  };
}
