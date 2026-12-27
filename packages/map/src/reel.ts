import type { Strands } from './strands.ts';
import {
  agree,
  type Core,
  type Curve,
  curve,
  flipped,
  K,
  nearestOn,
  type Path,
  type Ring,
  sideOf,
  slide,
  through,
  turned,
  unwind,
  winding,
  wound,
} from './unwind.ts';

/** Seconds a strand needs to come off the ball, or to get back on it. */
const PEEL = 1.1;

/** Where a strand goes that leaves its winding: away from the ball, or to a place of its own on it. */
export type Way = Curve | Spot;
type Spot = { name: string; x: number; y: number };
export type Ball = { core: Core; scale: number; spin: number };

type Strand = {
  rest: Ring;
  begin: number;
  turns: boolean;
  over: 1 | -1;
  off: number;
  way: Way | null;
  on: Ball | null;
};

/** Winds every strand on the ball and off it. A strand is always somewhere on that way, never in two places. */
export function createReel(strands: Strands) {
  const known: (Strand | undefined)[] = [];
  const path: Path = new Float32Array(K * 3);
  let same = false;
  let ball: Ball = { core: { x: 0, y: 0, r: 1 }, scale: 1, spin: 0 };
  let before = ball;
  let [grown, cos, sin] = [1, 1, 0];

  const lying = ({ rest, begin }: Strand, { core, scale, spin }: Ball): Ring =>
    turned(rest, core.r * scale, spin, begin);
  const place = (way: Spot, { core, scale }: Ball, turns: boolean): Ring => {
    const ring = through(way.name, core, scale, way);
    return turns ? flipped(ring) : ring;
  };
  const pose = (one: Strand, off: number): Path => {
    const { way, turns } = one;
    const on = ball;
    if (!off || !way) return wound(path, on.core, lying(one, on));
    if ('name' in way) {
      const to = place(way, on, turns);
      return off === 1 ? wound(path, on.core, to) : slide(path, on.core, lying(one, on), to, off);
    }
    return off === 1 ? curve(path, way) : unwind(path, on.core, lying(one, on), one.over, way, off);
  };
  /** A ring has no end until it is cut. It is cut where it lies nearest to where it goes. */
  const cut = (one: Strand, way: Way) => {
    const on = ball;
    const ring = lying({ ...one, begin: 0 }, on);
    if ('name' in way) {
      const to = place(way, on, false);
      one.begin = nearestOn(ring, to.u);
      one.turns = !agree(ring, to);
    } else {
      const { x, y } = on.core;
      one.begin = nearestOn(ring, [way.from[0] - x, way.from[1] - y, way.from[2]]);
      one.over = sideOf(ring, on.core, way.to);
    }
  };

  return {
    /** The ball as it is from now on. */
    turn(next: Ball) {
      same = next.core === ball.core && next.scale === ball.scale && next.spin === ball.spin;
      before = ball;
      ball = next;
      grown = next.scale / before.scale;
      cos = Math.cos(next.spin - before.spin);
      sin = Math.sin(next.spin - before.spin);
    },
    /** True for a strand that is where it belongs on a ball that did not change: nothing to work out. */
    rests: (slot: number, out: boolean): boolean => same && known[slot]?.off === (out ? 1 : 0),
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
      let one = known[slot];
      const fresh = !one;
      one ??= { rest: winding(slot), begin: 0, turns: false, over: 1, off: 0, way: null, on: null };
      known[slot] = one;
      const goal = way ? 1 : 0;
      const from = one.off;
      // What lies on the ball goes where the ball goes. That is most of the thread in most pictures.
      const along = seconds && from === goal && (!way || 'name' in way);
      if (along && one.on === before && before.core === ball.core) {
        strands.swing(slot, ball.core, grown, way ? 1 : cos, way ? 0 : sin);
        one.on = ball;
        return false;
      }
      if (seconds === null) one.off = goal;
      else one.off += Math.max(-seconds / PEEL, Math.min(seconds / PEEL, goal - from));
      if (way && !from && one.off) {
        cut(one, way);
        if (seconds !== null) {
          strands.lay(slot, pose(one, 0));
          strands.settle(slot);
        }
      }
      if (way) one.way = way;
      one.on = ball;
      pose(one, one.off);
      if (seconds && !fresh) strands.carry(slot, path);
      else strands.lay(slot, path);
      if (fresh) strands.settle(slot);
      return one.off !== goal;
    },
  };
}
