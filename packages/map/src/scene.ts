import { createStrands } from './strands.ts';
import { type Bundle, chance, isWhole, type Lens, type Mark, type Phase, type Placed } from './types.ts';

/** Strands the ball is made of before we know anything about the page. */
export const RESTING = 120;

/** Decides where every strand should be. Says nothing about how it gets there or what it looks like. */
export function createScene() {
  const strands = createStrands();
  const slots = new Map<string, number>();
  const resting: number[] = [];
  const spare: number[] = [];
  let marks: Mark[] = [];
  let placed: Placed | null = null;
  let index = new Map<string, number>();
  /** Radius of the ball as it is now, between whole and all pulled out. */
  let ball = 0;

  const slotOf = (at: number): number => slots.get((marks[at] as Mark).id) as number;

  const fill = () => {
    while (resting.length + slots.size < RESTING) resting.push(spare.pop() ?? strands.add());
  };

  return {
    strands,
    resting,
    slotOf,
    marks: () => marks,
    placed: () => placed,
    at: (id: string): number | undefined => index.get(id),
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
      const fresh: number[] = [];
      for (const { id } of next) {
        if (slots.has(id)) continue;
        const taken = resting.pop();
        const slot = taken ?? spare.pop() ?? strands.add();
        if (taken === undefined) fresh.push(slot);
        slots.set(id, slot);
      }
      marks = next;
      placed = where;
      index = new Map(next.map(({ id }, at) => [id, at]));
      for (const slot of fresh) {
        strands.loop(slot, String(slot), { ...where.core, r: ball || where.core.r }, 1);
        strands.settle(slot);
      }
    },

    aim(time: number, phase: Phase, lens: Lens) {
      if (!placed) return;
      const { core, x, y, bundles } = placed;
      const inside = marks.reduce((sum, mark) => sum + (mark.start > time ? 1 : 0), 0);
      const share = isWhole(phase)
        ? 1
        : phase === 'scanning'
          ? resting.length / RESTING
          : inside / Math.max(1, marks.length);
      ball = core.r + (core.ball - core.r) * share;
      const scale = ball / core.r;
      for (const slot of resting) strands.loop(slot, String(slot), core, scale);
      const home = new Map(bundles.map((bundle) => [bundle.owner, bundle]));
      const out = (bundle: Bundle, share: number) =>
        [core.x + (bundle.x - core.x) * share, core.y + (bundle.y - core.y) * share] as const;
      for (const [at, mark] of marks.entries()) {
        const slot = slotOf(at);
        const [ex, ey] = [x[at] as number, y[at] as number];
        const bundle = home.get(mark.owner);
        const parent = lens === 'calls' && mark.parent ? index.get(mark.parent) : undefined;
        const asker = parent === undefined ? undefined : marks[parent];
        if (mark.self) strands.loop(slot, mark.id, core, scale, { x: ex, y: ey });
        else if (!bundle || mark.start > time) strands.loop(slot, mark.id, core, scale);
        else if (parent === undefined || asker?.id === 'r0') {
          const angle = Math.atan2(bundle.y - core.y, bundle.x - core.x) + (chance(mark.id, 6) - 0.5) * 0.5;
          const edge = ball * 0.97;
          strands.thread(
            slot,
            [core.x + Math.cos(angle) * edge, core.y + Math.sin(angle) * edge],
            out(bundle, 0.62),
            [ex, ey],
          );
        } else {
          const [sx, sy] = [x[parent] as number, y[parent] as number];
          const bend =
            asker?.owner === mark.owner
              ? ([(sx + ex) / 2 + (ey - sy) * 0.35, (sy + ey) / 2 - (ex - sx) * 0.35] as const)
              : out(bundle, 0.62);
          strands.thread(slot, [sx, sy], bend, [ex, ey]);
        }
      }
    },
  };
}

export type Scene = ReturnType<typeof createScene>;
