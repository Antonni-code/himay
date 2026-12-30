import { BANDS, type Ball } from './ball.ts';
import { type Coil, TURN } from './coil.ts';
import { createTurns, left } from './roll.ts';
import { HIGH, type Rope } from './rope.ts';
import type { Box } from './types.ts';

/** What the ball rolls by: how large it is when it is small and when it is whole, how its yarn lies, and how much of that is out. */
export type Course = {
  x: number;
  y: number;
  core: number;
  full: number;
  thick: number;
  coil: Coil;
  whole: number;
  out: number;
  hung: number;
  /** How far away the eye is. Drawn flat, nothing looks smaller further away. */
  eye: number;
};

/** The ball on its way over the table: how large it is, where it stands, and how far it has turned under its own yarn. */
export function createRolling(ball: Ball, rope: Rope) {
  let size = 0;
  let stands = { x: 0, y: 0, z: 0 };
  let turns: { core: number; full: number; at: (out: number) => number } | null = null;
  /** How far it had turned when that was last looked at, and how far the yarn has run off without being laid. */
  let [drawn, flow, still] = [0, 0, true];

  return {
    size: () => size,
    stands: () => stands,
    /** How high the table is. */
    ground: () => stands.z - size * HIGH,
    /** How far the yarn has run past its place, for its twist. */
    flow: () => flow,
    /** Rolls it to where so much of its yarn is out, without `seconds` at once. False once it lies still. */
    step(course: Course, by: number, seconds: number | null, { w, h }: Box): boolean {
      const { x, core, full, thick, coil, whole, out, hung, eye } = course;
      // On a phone the words begin right below the yarn that hangs from a whole ball.
      const lifts = w < 900 ? full * 0.1 * hung : 0;
      const y = course.y - lifts;
      size = left(core, full, out);
      if (turns?.full !== full || turns.core !== core) turns = { core, full, at: createTurns(core, full) };
      // A small ball turns more often than a large one on the same way.
      const round = turns.at(out);
      const gone = (round - drawn) * BANDS * TURN;
      const run = by + gone;
      drawn = round;
      flow += by * size;
      ball.size(size / full);
      if (by) ball.slide(by);
      if (gone) ball.run(gone);
      // The yarn comes in under the address field, where one sees all of it. The table lies further away.
      const deep = 1 + (size * HIGH) / eye;
      const height = w < 900 ? y + size * 0.5 : Math.max(h * 0.9, h - 60);
      const from = [x - (x + 90) * deep, y + (height - y) * deep, 0] as const;
      // The table is as far under a whole ball as that is high. Once it rolls, only the ball sinks when it gets smaller.
      const table = -HIGH * (core + (full - core) * hung);
      const {
        x: ahead,
        y: down,
        z,
      } = rope.lay({ x, y, size, full, thick, coil, hung, from, table, eye, out: whole * out });
      stands = { x: ahead, y: down - lifts, z };
      ball.runs((rope.foot() + flow) / thick);
      const moves = still || run !== 0 || hung % 1 !== 0;
      const step = still ? null : seconds;
      const rolls = moves ? ball.turn(rope.leaves(), -run, step) : ball.rest(step ?? 0);
      rope.pose(still || !out || hung > 0);
      still = false;
      return moves || rolls;
    },
  };
}
