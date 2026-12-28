import { type Ball, createBall, THREAD } from './ball.ts';
import { leash } from './leash.ts';
import { createReel, type Way } from './reel.ts';
import { createStrands, type Point } from './strands.ts';
import {
  type Box,
  type Bundle,
  chance,
  isWhole,
  type Lens,
  type Mark,
  type Phase,
  type Placed,
} from './types.ts';
import { K } from './unwind.ts';

/** Threads that leave before most of the ball is gone. */
const MOST = 32;
/** How quickly the ball follows what has left it. */
const SHRINK = 3.4;
/** Seconds of waiting for a page, and how much of the ball has run off by the end of them. */
const PATIENCE = 4;
const RUNS_OFF = 0.42;

/** Every owner floats at a depth of its own, so turning the map tells its bundles apart. */
const depthOf = (mark: Mark, r: number): number =>
  (chance(mark.owner, 8) - 0.35) * r * 1.5 + (chance(mark.id, 9) - 0.5) * r * 0.4;

/** Decides where every strand should be. Says nothing about how it gets there or what it looks like. */
export function createScene() {
  const strands = createStrands();
  const ball: Ball = createBall();
  const reel = createReel(strands, ball);
  const slots = new Map<string, number>();
  /** The loose end: it runs from under the glass to the ball, and is what someone pulls who types an address. */
  const lead = strands.add();
  const spare: number[] = [];
  let marks: Mark[] = [];
  let placed: Placed | null = null;
  let index = new Map<string, number>();
  /** Radius of the ball as it is now, between whole and all pulled out, and where it is heading. */
  let [size, goal] = [0, 0];
  let waited = 0;
  let still = true;
  const line = new Float32Array(K * 3);

  const slotOf = (at: number): number => slots.get((marks[at] as Mark).id) as number;

  return {
    strands,
    ball,
    lead,
    slotOf,
    marks: () => marks,
    placed: () => placed,
    at: (id: string): number | undefined => index.get(id),
    off: reel.off,
    core: () => ({ x: placed?.core.x ?? 0, y: placed?.core.y ?? 0, r: size }),
    /** How thick the yarn is on the ball. It does not get finer when the ball gets smaller. */
    thick: () => (placed?.core.ball ?? 0) * THREAD,
    /** True while more yarn has left than the ball shows. */
    shrinks: () => goal < size * 0.98,
    /** True while the ball is being wound up again. */
    back: () => goal > size * 1.02,

    /** Starts again with a whole ball. */
    reset() {
      for (const slot of slots.values()) {
        reel.forget(slot);
        spare.push(slot);
      }
      slots.clear();
      marks = [];
      // The ball stays where it was. What was around it belongs to the page before.
      if (placed) placed = { ...placed, ids: [], bundles: [] };
      index = new Map();
      waited = 0;
    },

    /** Every new mark gets a strand, which lies on the ball until its turn has come. */
    set(next: Mark[], where: Placed) {
      const ids = new Set(next.map(({ id }) => id));
      const idle = new Map<string, number[]>();
      for (const { id, owner } of marks) {
        const slot = slots.get(id);
        if (ids.has(id) || slot === undefined) continue;
        slots.delete(id);
        idle.set(owner, [...(idle.get(owner) ?? []), slot]);
      }
      // A busy page is grouped anew all the time. A thread that already hangs at its owner then goes on for another one.
      for (const { id, owner } of next)
        if (!slots.has(id)) slots.set(id, idle.get(owner)?.pop() ?? spare.pop() ?? strands.add());
      for (const slot of [...idle.values()].flat()) {
        reel.forget(slot);
        spare.push(slot);
      }
      marks = next;
      placed = where;
      index = new Map(next.map(({ id }, at) => [id, at]));
    },

    /** Lets the end of the yarn run by an angle, and rolls the ball after it. False once it lies still. */
    wind(by: number, seconds: number, { h, w }: Box): boolean {
      if (!placed || !size) return false;
      const { x, y } = placed.core;
      ball.size(size / placed.core.ball);
      if (by) ball.run(by);
      ball.roll(by, [-x - 90, h * (w < 900 ? 0.5 : 0.74) - y, size * 0.3], still ? null : seconds);
      const { foot, away } = ball.end();
      leash(
        line,
        { x, y, r: size },
        foot,
        away,
        placed.core.ball * THREAD,
        h,
        w < 900,
        Math.abs(by) / seconds,
      );
      if (still) {
        strands.lay(lead, line);
        strands.settle(lead);
      } else strands.carry(lead, line);
      still = false;
      return by !== 0 || !ball.still();
    },

    /** With `seconds` the ball and its strands get there bit by bit. Returns false once they have. */
    aim(time: number, phase: Phase, lens: Lens, seconds: number | null = null): boolean {
      if (!placed) return false;
      const { core, x, y, bundles } = placed;
      if (phase === 'scanning') waited += seconds ?? 0;
      const gone = marks.reduce((sum, mark) => sum + (mark.start > time ? 0 : 1), 0);
      // Nobody knows how many are to come while the page loads. Once we do, the last one leaves the ball at its smallest.
      const last = phase === 'scanning' ? 0 : Math.exp(-Math.max(1, marks.length) / MOST);
      const ran = 1 - RUNS_OFF * (1 - Math.exp(-waited / PATIENCE));
      const share = isWhole(phase) ? 1 : (ran * (Math.exp(-gone / MOST) - last)) / (1 - last);
      goal = core.r + (core.ball - core.r) * share;
      if (seconds === null || !size || Math.abs(goal - size) < 0.2) size = goal;
      else size += (goal - size) * (1 - Math.exp(-seconds * SHRINK));
      ball.size(size / core.ball);
      reel.turn({ x: core.x, y: core.y, r: size });
      let moves = false;
      const move = (slot: number, way: Way | null) => {
        if (reel.move(slot, way, seconds)) moves = true;
      };
      const home = new Map(bundles.map((bundle) => [bundle.owner, bundle]));
      const out = (bundle: Bundle, part: number) =>
        [core.x + (bundle.x - core.x) * part, core.y + (bundle.y - core.y) * part, core.r * 0.8] as const;
      const strandEnd = (at: number): Point => {
        const mark = marks[at] as Mark;
        const flat = [x[at] as number, y[at] as number] as const;
        const [dx, dy] = [flat[0] - core.x, flat[1] - core.y];
        // Marks of the site itself lie on the ball, the others float around it.
        return [
          ...flat,
          mark.self ? Math.sqrt(Math.max(0, size ** 2 - dx * dx - dy * dy)) : depthOf(mark, core.ball * 0.6),
        ];
      };
      for (const [at, mark] of marks.entries()) {
        const slot = slotOf(at);
        // Between two layouts only the ball and what is on its way can move.
        if (seconds && reel.rests(slot, mark.start <= time)) continue;
        const [ex, ey] = [x[at] as number, y[at] as number];
        const end = strandEnd(at);
        const bundle = home.get(mark.owner);
        const parent = lens === 'calls' && mark.parent ? index.get(mark.parent) : undefined;
        const asker = parent === undefined ? undefined : marks[parent];
        if (mark.start > time) move(slot, null);
        else if (mark.self) move(slot, { name: mark.id, x: ex, y: ey });
        else if (!bundle) move(slot, null);
        else if (parent === undefined || asker?.id === 'r0') {
          const angle = Math.atan2(bundle.y - core.y, bundle.x - core.x) + (chance(mark.id, 6) - 0.5) * 0.9;
          const edge = size * 0.97;
          const from = [core.x + Math.cos(angle) * edge, core.y + Math.sin(angle) * edge, 0] as const;
          move(slot, { from, bend: out(bundle, 0.62), to: end });
        } else {
          const start = strandEnd(parent);
          const [sx, sy] = start;
          const bend =
            asker?.owner === mark.owner
              ? ([(sx + ex) / 2 + (ey - sy) * 0.35, (sy + ey) / 2 - (ex - sx) * 0.35, core.r * 0.5] as const)
              : out(bundle, 0.62);
          move(slot, { from: start, bend, to: end });
        }
      }
      return moves || size !== goal;
    },
  };
}

export type Scene = ReturnType<typeof createScene>;
