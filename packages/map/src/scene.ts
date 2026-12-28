import { type Ball, createBall, THREAD } from './ball.ts';
import { EYE } from './camera.ts';
import { BEGIN, type Coil, lengthOf, nearer, TURN } from './coil.ts';
import { createCords } from './cords.ts';
import { createDew, type Line } from './dew.ts';
import { askers, createLinks, NOBODY } from './links.ts';
import { createRipple } from './ripple.ts';
import { createRope, LIFT, table } from './rope.ts';
import { createSlots } from './slots.ts';
import { createStrands } from './strands.ts';
import { createTouch } from './touch.ts';
import type { Box, Lens, Mark, Phase, Placed } from './types.ts';
import { createWave } from './wave.ts';
import { createWay } from './way.ts';

/** Bands the ball loses until only its core is left. */
const BANDS = 5;

/** Decides where every strand should be. Says nothing about how it gets there or what it looks like. */
export function createScene() {
  const strands = createStrands();
  const ball: Ball = createBall();
  const ripple = createRipple();
  const rope = createRope(strands, ball, ripple);
  const cords = createCords(strands, rope);
  const links = createLinks(strands);
  const dew = createDew(strands);
  const way = createWay();
  const touch = createTouch();
  const slots = createSlots(strands, dew.forget);
  let marks: Mark[] = [];
  let placed: Placed | null = null;
  let index = new Map<string, number>();
  /** The site's own marks in the order in which they hang along the yarn. */
  let own: number[] = [];
  /** How the yarn lies now, and what it follows to where a new layout wants it: it starts as softly as it stops. */
  let [coil, pull]: [Coil | null, Coil | null] = [null, null];
  /** How long the whole yarn is when it lies like that. */
  let whole = 1;
  /** Radius of the ball as it is now. */
  let size = 0;
  /** How much of the yarn was out when the ball was last turned, and how far it has run off without being laid. */
  let [drawn, flow, still] = [0, 0, true];
  const wave = createWave();
  const line: Line = { at: rope.at, source: () => rope.fed() + size * LIFT * 0.6 };

  const slotOf = (at: number): number => slots.of((marks[at] as Mark).id);
  const spotOf = (at: number) => strands.end(slotOf(at));
  const thick = () => (placed?.core.ball ?? 0) * THREAD;
  return {
    strands,
    ball,
    rope,
    ripple,
    cords,
    links,
    touch,
    slotOf,
    marks: () => marks,
    placed: () => placed,
    at: (id: string): number | undefined => index.get(id),
    /** Lays the strand of one of the site's own marks along the piece of yarn between it and the drop before. */
    piece(at: number) {
      const before = own[own.indexOf(at) - 1];
      dew.pose(slotOf(at), before === undefined ? 0 : dew.where(slotOf(before)));
    },
    /** How far a mark is out: 0 is wound up, 1 is a whole drop. */
    off: dew.off,
    where: dew.where,
    /** How large its drop is by now, from 0 to 1. */
    swollen: dew.swollen,
    core: () => ({ x: placed?.core.x ?? 0, y: placed?.core.y ?? 0, r: size * touch.now().swell }),
    /** How thick the yarn is. It does not get finer when the ball gets smaller. */
    thick,
    /** The light that says that all is there: how far it is from the ball, and how strongly it falls on a place. */
    wave: wave.far,
    lit: (x: number, y: number): number =>
      wave.on(Math.hypot(x - (placed?.core.x ?? 0), y - (placed?.core.y ?? 0))),
    /** How far the yarn has run past its place, for its twist. */
    flow: () => flow,

    /** Starts again with a whole ball. */
    reset() {
      slots.clear();
      links.clear();
      marks = [];
      own = [];
      // The yarn stays where it was, and is wound up. What hung around it belongs to the page before.
      if (placed) placed = { ...placed, bundles: [], along: new Float32Array(0) };
      cords.set([]);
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
      cords.set(where.bundles);
    },

    /** Turns the ball after the yarn, and puts the yarn and all that hangs on it where it is now. False once all lies still. */
    wind(by: number, seconds: number, { h, w }: Box): boolean {
      if (!placed || !coil) return false;
      const { x, y } = placed.core;
      const { out, hung } = way.now();
      const run = by + (out - drawn) * BANDS * TURN;
      drawn = out;
      flow += by * size;
      ball.size(size / placed.core.ball);
      wave.within(x, y, w, h);
      if (run) ball.run(run);
      // The light that runs over the yarn lifts it.
      if (wave.far() > 0) ripple.lift((share) => rope.at(share * rope.whole()), x, y, wave.on, seconds);
      const waves = ripple.step(seconds, rope.whole(), rope.fed());
      const moves = still || run !== 0;
      const rolls = moves ? ball.turn(BEGIN - LIFT, -run, still ? null : seconds) : ball.rest(seconds);
      // It comes in behind the glass of the address field, never over the words above it. The table lies further away.
      const deep = 1 + size / 2 / EYE;
      const height = w < 900 ? y + size * 0.5 : Math.max(h * 0.85, h - 156);
      const from = [x - (x + 90) * deep, y + (height - y) * deep, 0] as const;
      // What is held at the address is yarn too. It lies on the table as soon as it is let go.
      const held = Math.hypot(from[0] - x, from[1] - y - size);
      const fed = whole * out * (1 - hung) + held * hung;
      rope.lay({ x, y, size, thick: thick(), coil, fed, hung, from });
      rope.pose(still || !out || hung > 0);
      still = false;
      for (const at of own) dew.pose(slotOf(at));
      const { ball: full, coil: goal } = placed.core;
      cords.lay({ x, y, wide: goal.x, high: goal.y, table: table(size) }, full * 0.2);
      for (const { owner, marks: list } of placed.bundles) {
        const { line, total } = cords.of(owner) ?? {};
        if (!line || !total) continue;
        let front = total;
        for (const at of list) {
          const slot = slotOf(at);
          if (!dew.off(slot)) continue;
          front = Math.min(front, dew.where(slot));
          dew.pose(slot);
        }
        cords.pose(owner, front);
      }
      links.pose(full * 0.55);
      return moves || rolls || waves;
    },

    /** With `seconds` the yarn and its strands get there bit by bit. Returns false once they have. */
    aim(time: number, phase: Phase, lens: Lens, seconds: number | null = null): boolean {
      if (!placed) return false;
      const { core, along, bundles } = placed;
      const before = coil;
      const near = seconds === null ? 1 : 1 - Math.exp(-seconds * 5);
      pull = near === 1 || !pull ? core.coil : nearer(pull, core.coil, near);
      coil = near === 1 || !coil ? core.coil : nearer(coil, pull, near);
      if (coil !== before) whole = lengthOf(coil);
      const gone = marks.reduce((sum, mark) => sum + (mark.start > time ? 0 : 1), 0);
      // While more is to come the drops share the yarn there is by then. They move on along it when it gets longer.
      const room = way.share(marks.length, marks.length, phase);
      const last = own.reduce(
        (far, at) => ((marks[at] as Mark).start > time ? far : (along[at] as number)),
        0,
      );
      const turns = way.go(Math.max(last * room, way.share(gone, marks.length, phase)), phase, seconds);
      const { out } = way.now();
      size = core.r + (core.ball - core.r) * Math.max(0, 1 - out) ** 1.4;
      let moves = turns || before !== coil;
      if (cords.move(seconds)) moves = true;
      for (const at of own) {
        const { start } = marks[at] as Mark;
        const goal = start > time ? null : (along[at] as number) * room * whole;
        if (dew.move(slotOf(at), line, goal, seconds)) moves = true;
      }
      for (const { owner, marks: list, places } of bundles) {
        const cord = cords.of(owner);
        if (!cord) continue;
        if (!cord.total && seconds !== null) {
          moves = true;
          continue;
        }
        list.forEach((at, i) => {
          const slot = slotOf(at);
          const place = places[i] as number;
          const far = dew.where(slot) - place;
          if (!dew.move(slot, cord.line, (marks[at] as Mark).start > time ? null : place, seconds)) return;
          moves = true;
          // It arrives with a jolt, and the cord swings for a moment.
          if (seconds && far > 7 && dew.where(slot) - place <= 7) cords.push(owner, 60 + 90 / (1 + i));
        });
      }
      if (links.move(lens === 'calls' ? askers(marks, time, index, spotOf) : NOBODY, seconds)) moves = true;
      return wave.step(out, turns || phase === 'scanning', seconds) || moves;
    },
  };
}

export type Scene = ReturnType<typeof createScene>;
