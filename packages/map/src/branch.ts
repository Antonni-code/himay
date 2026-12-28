import type { Rope } from './rope.ts';
import { K, type Path, type Strands } from './strands.ts';
import { type Point, soft } from './vector.ts';

/** Seconds a drop needs from the yarn to its owner. */
const LEAVES = 1.35;
/** The parts of that way: it has swollen, and it has reached the place where it lets go of the yarn. */
const SWOLLEN = 0.2;
const LETS_GO = 0.4;
/** By what angle it runs along the yarn before that. */
const RUN = 0.55;
/** How hard a thread is plucked when its drop arrives. */
const TWANG = 210;

/** From a point, bent through another, to a third. `on` is the place of the first one, where that is on the long yarn. */
export type Way = { from: Point; bend: Point; to: Point; on?: number };
type Branch = { off: number; way: Way | null };

/**
 * Threads to other companies. A drop swells on the long yarn, runs along it, lets go in the direction in which the yarn
 * lies, and draws a thread out of it all the way to its owner. Going back the thread is drawn in again.
 */
export function createBranches(strands: Strands, rope: Rope) {
  const known: (Branch | undefined)[] = [];
  const path: Path = new Float32Array(K * 3);
  let same = false;

  const pose = ({ way, off }: Branch): Path => {
    if (!way) return path;
    const { from, bend, to, on } = way;
    const free = on === undefined ? off : (off - LETS_GO) / (1 - LETS_GO);
    if (on !== undefined && free <= 0) {
      const ran = Math.max(0, (off - SWOLLEN * 0.5) / (LETS_GO - SWOLLEN * 0.5));
      const spot = rope.at(Math.max(0, on - RUN * (1 - ran * ran)));
      for (let k = 0; k < K; k++) path.set(spot, k * 3);
      return path;
    }
    const share = 1 - (1 - free) ** 3;
    for (let k = 0; k < K; k++) {
      const t = (share * k) / (K - 1);
      const s = 1 - t;
      const [a, b, c, d] = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t];
      for (const n of [0, 1, 2] as const)
        path[k * 3 + n] = from[n] * a + bend[n] * b + (bend[n] + (to[n] - bend[n]) * 0.35) * c + to[n] * d;
    }
    return path;
  };

  return {
    /** Says whether the yarn is where it was. Then nothing that hangs on it has to move. */
    turn(still: boolean) {
      same = still;
    },
    /** True for a thread that is where it belongs: nothing to work out. */
    rests: (slot: number, out: boolean): boolean => {
      const off = known[slot]?.off ?? 0;
      return out ? same && off === 1 : !off;
    },
    /** What nobody sees any more starts on the yarn again. */
    forget(slot: number) {
      known[slot] = undefined;
    },
    /** How far a drop is on its way: 0 is not there yet, 1 is with its owner. */
    off: (slot: number): number => known[slot]?.off ?? 0,
    swollen: (slot: number): number => soft(0, SWOLLEN, known[slot]?.off ?? 0),
    /**
     * `way` is null for a drop that has not left. `seconds` is how long it has been moving since the last call,
     * 0 when the map was laid out anew, and null when nothing may travel. Returns true while it is on its way.
     */
    move(slot: number, way: Way | null, seconds: number | null): boolean {
      const one = known[slot] ?? { off: 0, way: null };
      known[slot] = one;
      const goal = way ? 1 : 0;
      const from = one.off;
      if (seconds === null) one.off = goal;
      else one.off += Math.max(-seconds / LEAVES, Math.min(seconds / LEAVES, goal - from));
      if (way) one.way = way;
      if (!one.off) return false;
      pose(one);
      if (seconds && from) strands.carry(slot, path);
      else strands.lay(slot, path);
      if (!from) strands.settle(slot);
      // It arrives with a jolt, and the thread behind it sings for a moment.
      if (seconds && from < 1 && one.off === 1) strands.pluck([slot], slot % 2 ? TWANG : -TWANG);
      return one.off !== goal;
    },
  };
}
