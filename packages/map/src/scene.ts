import { createBall, THREAD } from './ball.ts';
import { type Coil, lengthOf, nearer } from './coil.ts';
import { createCords } from './cords.ts';
import { createDew, type Line } from './dew.ts';
import { askers, createLinks, NOBODY } from './links.ts';
import { createRipple } from './ripple.ts';
import { createRolling } from './rolling.ts';
import { createRope } from './rope.ts';
import { createSlots } from './slots.ts';
import { createStrands } from './strands.ts';
import { createSwell } from './swell.ts';
import { createTouch } from './touch.ts';
import type { Box, Mark, Phase, Placed } from './types.ts';
import { createWave } from './wave.ts';
import { createWay } from './way.ts';

/** Decides where every strand should be. Says nothing about how it gets there or what it looks like. */
export function createScene() {
  const strands = createStrands();
  const ball = createBall();
  const ripple = createRipple();
  const rope = createRope(strands, ripple);
  const rolling = createRolling(ball, rope);
  const cords = createCords(strands);
  const links = createLinks(strands);
  const dew = createDew(strands);
  const way = createWay();
  const touch = createTouch();
  const swell = createSwell();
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
  const wave = createWave();
  const line: Line = { at: rope.at, source: () => rope.fed() + rolling.size() * 0.5 };

  const slotOf = (at: number): number => slots.of((marks[at] as Mark).id);
  const spotOf = (at: number) => strands.end(slotOf(at));
  const seat = () => {
    const { x, y, z } = rolling.stands();
    return { x: (placed?.core.x ?? 0) + x, y: (placed?.core.y ?? 0) + y, z, r: rolling.size() };
  };
  const thick = () => (placed?.core.ball ?? 0) * THREAD;
  return {
    strands,
    ball,
    rope,
    ripple,
    cords,
    links,
    touch,
    swell,
    slotOf,
    marks: () => marks,
    placed: () => placed,
    at: (id: string): number | undefined => index.get(id),
    /** Lays the strand of one of the site's own marks along the piece of yarn between it and the drop before, twist and all. */
    piece(at: number) {
      const before = own[own.indexOf(at) - 1];
      dew.pose(slotOf(at), before === undefined ? 0 : dew.where(slotOf(before)));
    },
    /** How far a mark is out: 0 is wound up, 1 is a whole drop. */
    off: dew.off,
    where: dew.where,
    /** Lets the drop under the pointer swell a little. True while one is on its way. */
    swells(id: string | null, seconds: number | null): boolean {
      const at = id === null ? undefined : index.get(id);
      return swell.step(at === undefined ? null : slotOf(at), seconds);
    },
    /** How large its drop is by now, from 0 to 1, and a little more under the pointer. */
    swollen: (slot: number) => dew.swollen(slot) * swell.at(slot),
    /** The ball, wherever it has rolled to. */
    core: seat,
    /** How high the table is. */
    ground: rolling.ground,
    middle: () => ({ x: placed?.core.x ?? 0, y: placed?.core.y ?? 0 }),
    /** How thick the yarn is. It does not get finer when the ball gets smaller. */
    thick,
    /** The light that says that all is there: how far it is from the ball, and how strongly it falls on a place. */
    wave: wave.far,
    lit: (x: number, y: number): number =>
      wave.on(Math.hypot(x - (placed?.core.x ?? 0), y - (placed?.core.y ?? 0))),
    /** How far the yarn has run past its place, for its twist. */
    flow: rolling.flow,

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

    /** Turns the ball after the yarn, and puts all that hangs on it where it is now, without `seconds` at once. False once it lies still. */
    wind(by: number, seconds: number | null, box: Box, eye = Number.POSITIVE_INFINITY): boolean {
      if (!placed || !coil) return false;
      const { x, y, r: core, ball: full } = placed.core;
      wave.within(x, y, box.w, box.h);
      // The light that runs over the yarn lifts it.
      if (wave.far() > 0) ripple.lift((share) => rope.at(share * rope.whole()), x, y, wave.on, seconds ?? 1);
      const waves = ripple.step(seconds ?? 1, rope.whole(), rope.fed());
      const course = { x, y, core, full, thick: thick(), coil, whole, eye, ...way.now() };
      const rolls = rolling.step(course, by, seconds, box);
      for (const at of own) dew.pose(slotOf(at));
      const { r: size, ...on } = seat();
      cords.lay({ ...on, size, table: rolling.ground() }, full * 0.2);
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
      return rolls || waves;
    },

    /** With `seconds` the yarn and its strands get there bit by bit, and so do the threads to and from the file it is `about`. False once they have. */
    aim(time: number, phase: Phase, about: string | null, seconds: number | null = null): boolean {
      if (!placed) return false;
      const { core, along, bundles } = placed;
      const before = coil;
      const near = seconds === null ? 1 : 1 - Math.exp(-seconds * 5);
      pull = near === 1 || !pull ? core.coil : nearer(pull, core.coil, near);
      coil = near === 1 || !coil ? core.coil : nearer(coil, pull, near);
      if (coil !== before) {
        const old = whole;
        whole = lengthOf(coil);
        // What lies there already does not get longer when there is to be more.
        if (before && seconds !== null) way.keep(old / whole);
      }
      const gone = marks.reduce((sum, mark) => sum + (mark.start > time ? 0 : 1), 0);
      // While more is to come the drops share the yarn there is by then. They move on along it when it gets longer.
      way.still(seconds === null);
      const room = way.share(marks.length, marks.length, phase);
      const last = own.reduce(
        (far, at) => ((marks[at] as Mark).start > time ? far : (along[at] as number)),
        0,
      );
      const goes = way.go(Math.max(last * room, way.share(gone, marks.length, phase)), phase, seconds);
      const { out } = way.now();
      let moves = goes || before !== coil;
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
      if (links.move(about ? askers(marks, time, index, spotOf, about) : NOBODY, seconds)) moves = true;
      return wave.step(out, goes || phase === 'scanning', seconds) || moves;
    },
  };
}

export type Scene = ReturnType<typeof createScene>;
