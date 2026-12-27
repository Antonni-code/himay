import { createReel, type Way } from './reel.ts';
import { createStrands, levelOf, type Point } from './strands.ts';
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
import { curve, K } from './unwind.ts';

/** Strands the ball is made of before we know anything about the page. */
export const RESTING = 90;

/** Threads that leave before most of the ball is gone. */
const MOST = 32;
/** How quickly the ball follows what has left it. */
const SHRINK = 5;

/** Every owner floats at a depth of its own, so turning the map tells its bundles apart. */
const depthOf = (mark: Mark, r: number): number =>
  (chance(mark.owner, 8) - 0.35) * r * 1.5 + (chance(mark.id, 9) - 0.5) * r * 0.4;

/** Decides where every strand should be. Says nothing about how it gets there or what it looks like. */
export function createScene() {
  const strands = createStrands();
  const reel = createReel(strands);
  const slots = new Map<string, number>();
  /** The loose end: it runs from under the glass to the ball, and is what someone pulls who types an address. */
  const lead = strands.add();
  const resting: number[] = [];
  const spare: number[] = [];
  let marks: Mark[] = [];
  let placed: Placed | null = null;
  let index = new Map<string, number>();
  /** Radius of the ball as it is now, between whole and all pulled out. */
  let ball = 0;
  let spin = 0;
  const line = new Float32Array(K * 3);

  const slotOf = (at: number): number => slots.get((marks[at] as Mark).id) as number;

  const fill = () => {
    while (resting.length + slots.size < RESTING) resting.push(spare.pop() ?? strands.add());
    // The last one is taken first, so the ball comes apart from the outside, winding after winding.
    resting.sort((a, b) => levelOf(a) - levelOf(b));
  };

  return {
    strands,
    resting,
    lead,
    slotOf,
    marks: () => marks,
    placed: () => placed,
    at: (id: string): number | undefined => index.get(id),
    spin: () => spin,
    off: reel.off,
    core: () => ({ x: placed?.core.x ?? 0, y: placed?.core.y ?? 0, r: ball }),

    /** Starts again with a whole ball. */
    reset() {
      for (const slot of slots.values()) spare.push(slot);
      slots.clear();
      marks = [];
      // The ball stays where it was. What was around it belongs to the page before.
      if (placed) placed = { ...placed, ids: [], bundles: [] };
      index = new Map();
      fill();
    },

    /** New marks take over a strand of the ball, so what is pulled out really comes from it. */
    set(next: Mark[], where: Placed) {
      const ids = new Set(next.map(({ id }) => id));
      for (const [id, slot] of slots) {
        if (ids.has(id)) continue;
        slots.delete(id);
        spare.push(slot);
      }
      for (const { id } of next) {
        if (slots.has(id)) continue;
        const taken = resting.pop();
        const slot = taken ?? spare.pop() ?? strands.add();
        if (taken === undefined) reel.forget(slot);
        slots.set(id, slot);
      }
      marks = next;
      placed = where;
      index = new Map(next.map(({ id }, at) => [id, at]));
    },

    /** Turns the ball a little further. The marks on it stay where they can be read. */
    wind(by: number) {
      spin += by;
    },

    /** With `seconds` the ball and its strands get there bit by bit. Returns false once they have. */
    aim(time: number, phase: Phase, lens: Lens, { w, h }: Box, seconds: number | null = null): boolean {
      if (!placed) return false;
      const { core, x, y, bundles } = placed;
      const gone = marks.reduce((sum, mark) => sum + (mark.start > time ? 0 : 1), 0);
      // Nobody knows how many are to come while the page loads. Once we do, the last one leaves the ball at its smallest.
      const last = phase === 'scanning' ? 0 : Math.exp(-Math.max(1, marks.length) / MOST);
      const share = isWhole(phase) ? 1 : (Math.exp(-gone / MOST) - last) / (1 - last);
      const goal = core.r + (core.ball - core.r) * share;
      if (seconds === null || !ball || Math.abs(goal - ball) < 0.2) ball = goal;
      else ball += (goal - ball) * (1 - Math.exp(-seconds * SHRINK));
      const scale = ball / core.r;
      reel.turn({ core, scale, spin });
      let moves = false;
      const move = (slot: number, way: Way | null) => {
        if (reel.move(slot, way, seconds)) moves = true;
      };
      // Between two layouts only the ball and what is on its way can move.
      const rests = (slot: number, out: boolean) => seconds && reel.rests(slot, out);
      for (const slot of resting) if (!rests(slot, false)) move(slot, null);
      const [low, narrow] = [isWhole(phase), w < 900];
      const pull = [
        [-90, narrow ? core.y + ball * 0.5 : h * (low ? 0.8 : 0.7), 0],
        [core.x * (low ? 0.72 : 0.62), narrow ? core.y + ball * 1.1 : h * (low ? 0.97 : 0.8), 0],
        [core.x - ball * 0.42, core.y + ball * 0.86, 0],
      ] as const;
      strands.lay(lead, curve(line, { from: pull[0], bend: pull[1], to: pull[2] }));
      const home = new Map(bundles.map((bundle) => [bundle.owner, bundle]));
      const out = (bundle: Bundle, share: number) =>
        [core.x + (bundle.x - core.x) * share, core.y + (bundle.y - core.y) * share, core.r * 0.8] as const;
      const strandEnd = (at: number): Point => {
        const mark = marks[at] as Mark;
        const flat = [x[at] as number, y[at] as number] as const;
        const [dx, dy] = [flat[0] - core.x, flat[1] - core.y];
        // Marks of the site itself lie on the ball, the others float around it.
        const z = mark.self ? Math.sqrt(Math.max(0, core.r ** 2 - dx * dx - dy * dy)) : depthOf(mark, core.r);
        return [...flat, z * (mark.self ? scale : 1)];
      };
      for (const [at, mark] of marks.entries()) {
        const slot = slotOf(at);
        if (rests(slot, mark.start <= time)) continue;
        const end = [x[at] as number, y[at] as number, depthOf(mark, core.r)] as const;
        const [ex, ey] = end;
        const bundle = home.get(mark.owner);
        const parent = lens === 'calls' && mark.parent ? index.get(mark.parent) : undefined;
        const asker = parent === undefined ? undefined : marks[parent];
        if (mark.start > time) move(slot, null);
        else if (mark.self) move(slot, { name: mark.id, x: ex, y: ey });
        else if (!bundle) move(slot, null);
        else if (parent === undefined || asker?.id === 'r0') {
          const angle = Math.atan2(bundle.y - core.y, bundle.x - core.x) + (chance(mark.id, 6) - 0.5) * 0.5;
          const edge = ball * 0.97;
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
      return moves || ball !== goal;
    },
  };
}

export type Scene = ReturnType<typeof createScene>;
