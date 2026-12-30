import { K, type Path, type Strands } from './strands.ts';
import { type Point, soft } from './vector.ts';

/** Seconds in which a drop swells out of the yarn. */
const SWELLS = 0.5;
/** How firmly a drop is drawn to its place, and what holds it back. */
const PULL = 24;
const DRAG = 9;

/** Whatever a drop can hang on. A place on it is counted in pixels from its free end. */
export type Line = {
  at: (m: number) => Point;
  /** Where the drops of this line come out of the yarn. */
  source: () => number;
};
type Drop = { line: Line; at: number; speed: number; grown: number; rests: boolean };

/**
 * Every file is a drop on a line: the site's own on the one long yarn, the others on the cord of their owner. It swells
 * where that line comes from, is carried along and stops behind the drop before it, like pearls on a string.
 */
export function createDew(strands: Strands) {
  const known: (Drop | undefined)[] = [];
  const path: Path = new Float32Array(K * 3);
  const run = new Float32Array(K);

  return {
    /** How far it is out: 0 is still wound up, 1 is a whole drop. */
    off: (slot: number): number => known[slot]?.grown ?? 0,
    where: (slot: number): number => known[slot]?.at ?? 0,
    forget(slot: number) {
      known[slot] = undefined;
    },
    /** `goal` is its place on the line, null for one that is still wound up. Returns true while it is on its way. */
    move(slot: number, line: Line, goal: number | null, seconds: number | null): boolean {
      const source = line.source();
      let one = known[slot];
      if (!one || one.line !== line) one = { line, at: source, speed: 0, grown: 0, rests: false };
      known[slot] = one;
      if (goal === null && !one.grown) return false;
      // Without a way to go, it does not matter how far the line is out by now.
      const to = goal === null ? source : seconds === null ? goal : Math.min(goal, source);
      if (goal !== null && !one.grown) [one.at, one.speed] = [source, 0];
      if (seconds === null) {
        [one.at, one.speed, one.grown, one.rests] = [to, 0, goal === null ? 0 : 1, true];
        return false;
      }
      // It has to be a drop before anything can carry it off.
      const firm = goal === null ? PULL : PULL * soft(0.05, 0.7, one.grown);
      const steps = Math.ceil(seconds / 0.02);
      for (let n = 0; n < steps; n++) {
        const h = seconds / steps;
        one.speed += (firm * (to - one.at) - DRAG * one.speed) * h;
        one.at += one.speed * h;
      }
      one.at = Math.max(0, one.at);
      one.grown = Math.max(0, Math.min(1, one.grown + (goal === null ? -1.6 : 1) * (seconds / SWELLS)));
      one.rests = Math.abs(to - one.at) + Math.abs(one.speed) < 0.4 && one.grown === (goal === null ? 0 : 1);
      if (one.rests) [one.at, one.speed] = [to, 0];
      return !one.rests;
    },
    /**
     * Puts the drop where its line is now. Its strand is the piece of the line from the place `from` up to it, or without
     * that only the last bit, which says how the line lies there.
     */
    pose(slot: number, from?: number) {
      const one = known[slot];
      if (!one?.grown) return;
      const { line, at } = one;
      if (from === undefined) {
        strands.hang(slot, line.at(at - 9), line.at(at));
        return;
      }
      for (let k = 0; k < K; k++) {
        run[k] = from + ((at - from) * k) / (K - 1);
        path.set(line.at(run[k] as number), k * 3);
      }
      strands.lay(slot, path);
      strands.settle(slot);
      strands.measure(slot, run);
    },
    /** How large it is for its size: it swells quickly at first. */
    swollen: (slot: number): number => soft(0, 1, Math.sqrt(known[slot]?.grown ?? 0)),
  };
}

export type Dew = ReturnType<typeof createDew>;
