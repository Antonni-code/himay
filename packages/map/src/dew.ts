import { LIFT, type Rope } from './rope.ts';
import { K, type Path, type Strands } from './strands.ts';
import { soft } from './vector.ts';

/** Seconds in which a drop swells out of the yarn. */
const SWELLS = 0.55;
/** How firmly a drop is drawn to its place on the yarn, and what holds it back. It runs a little too far and comes back. */
const PULL = 20;
const DRAG = 7.4;

type Drop = { at: number; speed: number; grown: number };

/**
 * The site's own files are drops on the yarn. Each one swells where the yarn leaves the ball, is carried down with it and
 * runs along it to its place. Its strand is the piece of yarn between it and the drop before.
 */
export function createDew(strands: Strands, rope: Rope) {
  const known = new Map<number, Drop>();
  const path: Path = new Float32Array(K * 3);

  return {
    off: (slot: number): number => known.get(slot)?.grown ?? 0,
    has: (slot: number): boolean => known.has(slot),
    forget(slot: number) {
      known.delete(slot);
    },
    /**
     * `goal` is its place on the yarn, null for one that is still wound up. `head` is where the yarn is being laid now.
     * Returns true while it is on its way.
     */
    move(slot: number, goal: number | null, head: number, seconds: number | null): boolean {
      const born = head + LIFT * 0.8;
      const one = known.get(slot) ?? { at: born, speed: 0, grown: 0 };
      known.set(slot, one);
      // What is not laid yet hangs in the air with the yarn it sits on.
      const to = goal === null ? born : Math.min(goal, head + LIFT * 0.55);
      if (goal !== null && !one.grown) [one.at, one.speed] = [born, 0];
      if (seconds === null) {
        [one.at, one.speed, one.grown] = [to, 0, goal === null ? 0 : 1];
        return false;
      }
      const steps = Math.ceil(seconds / 0.02);
      for (let n = 0; n < steps; n++) {
        const h = seconds / steps;
        one.speed += (PULL * (to - one.at) - DRAG * one.speed) * h;
        one.at += one.speed * h;
      }
      one.at = Math.max(0, one.at);
      one.grown = Math.max(0, Math.min(1, one.grown + (goal === null ? -2 : 1) * (seconds / SWELLS)));
      const rests = Math.abs(to - one.at) + Math.abs(one.speed) < 0.006;
      if (rests) [one.at, one.speed] = [to, 0];
      return !rests || (one.grown !== 1 && goal !== null) || (one.grown !== 0 && goal === null);
    },
    /** Puts the drop where its yarn is now. `before` is the drop that hangs in front of it, if there is one. */
    pose(slot: number, before: number | null) {
      const one = known.get(slot);
      if (!one?.grown) return;
      const from = before === null ? 0 : (known.get(before)?.at ?? 0);
      for (let k = 0; k < K; k++) path.set(rope.at(from + ((one.at - from) * k) / (K - 1)), k * 3);
      strands.lay(slot, path);
      strands.settle(slot);
    },
    /** How large it is for its size: it swells quickly at first. */
    swollen: (slot: number): number => soft(0, 1, Math.sqrt(known.get(slot)?.grown ?? 0)),
  };
}

export type Dew = ReturnType<typeof createDew>;
