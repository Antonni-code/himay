import { type Ball, createBall, THREAD } from './ball.ts';
import { createBranches, type Way } from './branch.ts';
import { EYE } from './camera.ts';
import { BEGIN, type Coil, nearer, ruler, TURN } from './coil.ts';
import { createDew } from './dew.ts';
import { createRope, LIFT, table } from './rope.ts';
import { createSlots } from './slots.ts';
import { createStrands } from './strands.ts';
import { createTouch } from './touch.ts';
import { type Box, type Bundle, chance, type Lens, type Mark, type Phase, type Placed } from './types.ts';
import { long, type Point, plus } from './vector.ts';
import { createWay } from './way.ts';

/** Every owner floats at a depth of its own, so turning the map tells its bundles apart. */
const depthOf = (mark: Mark, r: number): number =>
  (chance(mark.owner, 8) - 0.2) * r * 1.2 + (chance(mark.id, 9) - 0.5) * r * 0.4;

/** Decides where every strand should be. Says nothing about how it gets there or what it looks like. */
export function createScene() {
  const strands = createStrands();
  const ball: Ball = createBall();
  const rope = createRope(strands, ball);
  const branches = createBranches(strands, rope);
  const dew = createDew(strands, rope);
  const way = createWay();
  const touch = createTouch();
  const slots = createSlots(strands, (slot) => {
    branches.forget(slot);
    dew.forget(slot);
  });
  let marks: Mark[] = [];
  let placed: Placed | null = null;
  let index = new Map<string, number>();
  /** The site's own marks in the order in which they hang along the yarn. */
  let own: number[] = [];
  let rule = ruler({ x: 1, y: 1, inner: 0.5, turns: 1 });
  /** How the yarn lies now, and what it follows to where a new layout wants it: it starts as softly as it stops. */
  let coil: Coil | null = null;
  let pull: Coil | null = null;
  /** Radius of the ball as it is now. */
  let size = 0;
  /** How far the yarn was laid when the ball was last turned, and how far it has run off without being laid. */
  let [laid, flow, still] = [0, 0, true];

  const slotOf = (at: number): number => slots.of((marks[at] as Mark).id);
  const thick = () => (placed?.core.ball ?? 0) * THREAD;

  return {
    strands,
    ball,
    rope,
    touch,
    slotOf,
    marks: () => marks,
    placed: () => placed,
    at: (id: string): number | undefined => index.get(id),
    /** How far a mark is out: 0 is wound up, 1 is there. */
    off: (slot: number): number => (dew.has(slot) ? dew.off(slot) : branches.off(slot)),
    /** How large its drop is by now, from 0 to 1. */
    swollen: (slot: number): number => (dew.has(slot) ? dew.swollen(slot) : branches.swollen(slot)),
    core: () => ({ x: placed?.core.x ?? 0, y: placed?.core.y ?? 0, r: size * touch.now().swell }),
    /** How thick the yarn is. It does not get finer when the ball gets smaller. */
    thick,
    /** How far the yarn has run past its place, for its twist. */
    flow: () => flow,

    /** Starts again with a whole ball. */
    reset() {
      slots.clear();
      marks = [];
      own = [];
      // The yarn stays where it was, and is wound up. What hung around it belongs to the page before.
      if (placed) placed = { ...placed, ids: [], bundles: [], along: new Float32Array(0) };
      index = new Map();
      way.reset();
    },

    /** Every new mark gets a strand, which lies on the ball until its turn has come. */
    set(next: Mark[], where: Placed) {
      slots.take(marks, next);
      marks = next;
      placed = where;
      index = new Map(next.map(({ id }, at) => [id, at]));
      own = next.flatMap(({ self }, at) => (self ? [at] : []));
      own.sort((a, b) => (where.along[a] as number) - (where.along[b] as number));
      rule = ruler(where.core.coil);
    },

    /** Turns the ball after the yarn, and puts the yarn and its drops where they are now. False once all lies still. */
    wind(by: number, seconds: number, { h, w }: Box): boolean {
      if (!placed || !coil) return false;
      const { x, y } = placed.core;
      const { head, loose, pulled } = way.now();
      const orbit = head - laid;
      laid = head;
      // The end that is drawn in goes back on the ball.
      const run = by - (pulled * w * 0.45) / size;
      flow += by * size;
      ball.size(size / placed.core.ball);
      if (orbit + run) ball.run(orbit + run);
      const moves = still || orbit !== 0 || run !== 0;
      const angle = BEGIN - head - LIFT;
      const rolls = moves ? ball.turn(angle, -run, still ? null : seconds) : ball.rest(seconds);
      // It comes in behind the glass of the address field, never over the words above it. The table lies further away.
      const deep = 1 + size / 2 / EYE;
      const height = w < 900 ? y + size * 0.5 : Math.max(h * 0.85, h - 156);
      const from = [x - (x + 90) * deep, y + (height - y) * deep, 0] as const;
      rope.lay({ x, y, size, thick: thick(), coil, head, loose, from });
      rope.pose(still || loose < 1);
      let before: number | null = null;
      for (const at of own) {
        const slot = slotOf(at);
        dew.pose(slot, before);
        if (dew.off(slot)) before = slot;
      }
      still = false;
      return moves || rolls;
    },

    /** With `seconds` the yarn and its strands get there bit by bit. Returns false once they have. */
    aim(time: number, phase: Phase, lens: Lens, seconds: number | null = null): boolean {
      if (!placed) return false;
      const { core, x, y, along, bundles } = placed;
      const before = coil;
      const near = seconds === null ? 1 : 1 - Math.exp(-seconds * 5);
      pull = near === 1 || !pull ? core.coil : nearer(pull, core.coil, near);
      coil = near === 1 || !coil ? core.coil : nearer(coil, pull, near);
      const all = coil.turns * TURN;
      const gone = marks.reduce((sum, mark) => sum + (mark.start > time ? 0 : 1), 0);
      // While more is to come the drops share the yarn there is by then. They move up along it when it gets longer.
      const share = way.share(marks.length, marks.length, phase);
      const room = rule.of(all * share);
      const goals = own.map((at) => rule.at((along[at] as number) * room));
      const last = own.reduce(
        (far, at, i) => ((marks[at] as Mark).start > time ? far : (goals[i] as number)),
        0,
      );
      const turns = way.go(Math.max(last, all * way.share(gone, marks.length, phase)), phase, seconds);
      const { head } = way.now();
      const was = size;
      size = core.r + (core.ball - core.r) * (1 - Math.min(1, head / all)) ** 1.5;
      rope.lay({ x: core.x, y: core.y, size, thick: thick(), coil, head, loose: 0, from: [0, 0, 0] });
      const same = before === coil && was === size;
      branches.turn(same && !turns);
      let moves = turns || !same;
      own.forEach((at, i) => {
        const goal = (marks[at] as Mark).start > time ? null : (goals[i] as number);
        if (dew.move(slotOf(at), goal, head, seconds)) moves = true;
      });

      const move = (slot: number, to: Way | null) => {
        if (branches.move(slot, to, seconds)) moves = true;
      };
      const home = new Map(bundles.map((bundle) => [bundle.owner, bundle]));
      const endOf = (at: number): Point =>
        (marks[at] as Mark).self
          ? rope.at(goals[own.indexOf(at)] as number)
          : [x[at] as number, y[at] as number, depthOf(marks[at] as Mark, core.ball * 0.6)];
      /** Threads of one bundle leave the outermost turn side by side, in the direction in which the yarn lies. */
      const leave = (bundle: Bundle, mark: Mark, to: Point): Way => {
        const lay = core.coil;
        const angle = Math.atan2((bundle.y - core.y) / lay.y, (bundle.x - core.x) / lay.x);
        const back = 0.8 + (chance(mark.id, 6) - 0.5) * 0.26;
        const c = Math.min(head, (((BEGIN - angle - back) % TURN) + TURN) % TURN);
        const [from, next] = [rope.at(c), rope.at(c + 0.03)];
        const far = Math.hypot(to[0] - from[0], to[1] - from[1]);
        const bend = plus(from, long(plus(next, from, -1), 1), far * 0.5);
        return { on: c, from, bend: [bend[0], bend[1], table(size) + far * 0.22], to };
      };
      for (const [at, mark] of marks.entries()) {
        if (mark.self) continue;
        const slot = slotOf(at);
        // Between two layouts only the ball and what is on its way can move.
        if (seconds && branches.rests(slot, mark.start <= time)) continue;
        const bundle = home.get(mark.owner);
        if (mark.start > time || !bundle) {
          move(slot, null);
          continue;
        }
        const to = endOf(at);
        const parent = lens === 'calls' && mark.parent ? index.get(mark.parent) : undefined;
        if (parent === undefined || (marks[parent] as Mark).id === 'r0') {
          move(slot, leave(bundle, mark, to));
          continue;
        }
        const from = endOf(parent);
        const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
        const bend = [
          (from[0] + to[0]) / 2 + dy * 0.3,
          (from[1] + to[1]) / 2 - dx * 0.3,
          core.ball * 0.2,
        ] as const;
        move(slot, { from, bend, to });
      }
      return moves;
    },
  };
}

export type Scene = ReturnType<typeof createScene>;
