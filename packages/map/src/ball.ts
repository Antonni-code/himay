import { chance } from './types.ts';
import type { Ring } from './unwind.ts';
import {
  cross,
  dot,
  long,
  type Matrix,
  mix,
  NONE,
  type Point,
  plus,
  rotate,
  soft,
  spun,
  unrotate,
} from './vector.ts';

/** Bands that are drawn, from the outermost inwards. Under the last one everything is wool. */
export const LAYERS = 30;
/** How thick the yarn is on a whole ball with a radius of 1. It stays that thick while the ball gets smaller. */
export const THREAD = 0.05;
const TURN = Math.PI * 2;
/** Where the running end should leave the ball: low and in front, where one sees it come off. */
const LOW: Point = [0, 0.8, 0.6];
/** Radians a second at most, also when the ball rolls over to its next band. */
const FASTEST = 14;

/** Windings that a hand laid side by side. `low` and `high` have been taken off its two edges. */
type Band = { u: Point; q: Point; pole: Point; lean: number; threads: number; low: number; high: number };

function lay(index: number): Band {
  const name = `band${index}`;
  const [turn, tilt] = [chance(name, 2) * TURN, chance(name, 3) * 2 - 1];
  const wide = Math.sqrt(1 - tilt * tilt);
  const pole: Point = [Math.cos(turn) * wide, tilt, Math.sin(turn) * wide];
  const u = long(cross(pole, [0.31, 0.8, 0.52]), 1);
  const threads = 3 + Math.floor(chance(name, 6) * 5);
  return { u, q: cross(pole, u), pole, lean: (chance(name, 9) - 0.5) * 0.6, threads, low: 0, high: 0 };
}

/**
 * The ball of yarn. It is nothing but bands of windings over each other: what comes off is really gone, and what lay under
 * it is seen. One end is always running. The ball rolls so that this end leaves it where it is pulled.
 */
export function createBall() {
  const bands = new Map<number, Band>();
  const at = (index: number): Band => {
    const band = bands.get(index) ?? lay(index);
    bands.set(index, band);
    return band;
  };
  let first = 0;
  /** How much of the running winding is gone, where it began, and which way round it comes off. */
  let [part, begin, way] = [0, 0, 1];
  let turned: Matrix = NONE;
  let pull: Point = [-1, 0.2, 0.1];
  let foot: Point = LOW;
  /** How far the end still is from the winding it went on to. */
  let slip: Point = [0, 0, 0];
  let roll: Point = [0, 0, 0];
  let [run, rolled] = [0, 0];
  /** How thick the yarn is on the ball as it is now. */
  let wide = THREAD;

  /** Where the end should leave, and the axis the ball then rolls about. */
  const wish = () => {
    const spot = long(plus(LOW, pull, -dot(LOW, pull)), 1);
    return { spot, axis: cross(pull, spot) };
  };
  const point = ({ u, q, pole, lean, threads, low }: Band, angle: number): Point => {
    const high = lean + (low + 0.5 - threads / 2) * wide;
    const [a, b] = [Math.cos(angle) * Math.cos(high), Math.sin(angle) * Math.cos(high)];
    return plus(plus(plus([0, 0, 0], u, a), q, b), pole, Math.sin(high));
  };
  const front = (): Point => rotate(turned, point(at(first), begin + way * part * TURN));
  /** Where many threads leave at once the outermost band changes all the time. The end does not run after each of them. */
  const held = (): Point => {
    const [{ spot }, next] = [wish(), front()];
    return long(mix(spot, next, soft(0, 0.75, dot(next, spot))), 1);
  };
  /** The end goes on in another winding, as near as it can to where it was. */
  const start = () => {
    const { u, q, pole } = at(first);
    const near = unrotate(turned, foot);
    begin = Math.atan2(dot(q, near), dot(u, near));
    way = dot(rotate(turned, pole), wish().axis) < 0 ? -1 : 1;
    slip = plus(foot, held(), -1);
  };
  const left = ({ threads, low, high }: Band) => threads - low - high;
  const skip = () => {
    if (left(at(first)) > 0) return;
    first++;
    start();
  };
  /** Back to the band before, where something is missing. */
  const refill = () => {
    if (at(first).low || at(first).high) return;
    first--;
    start();
  };

  return {
    /** The yarn stays as thick as it is, so on a smaller ball a winding is wider. */
    size(share: number) {
      wide = THREAD / Math.max(0.1, share);
    },
    /** Takes a whole winding off, for a thread that goes its own way. In space, for a ball with a radius of 1. */
    take(): Ring {
      let band = at(first);
      if (left(band) === 1 && part) {
        band.low++;
        part = 0;
        skip();
        band = at(first);
      }
      band.high++;
      const high = band.lean + (band.threads / 2 - band.high + 0.5) * wide;
      const [u, pole] = [rotate(turned, band.u), rotate(turned, band.pole)];
      skip();
      return { u, q: cross(pole, u), pole, wide: Math.cos(high), off: Math.sin(high) };
    },
    /** Puts a winding back. */
    give() {
      refill();
      const band = at(first);
      if (band.high) band.high--;
      else band.low--;
    },
    /** Lets the end run by an angle. Below zero it is wound up again. */
    run(by: number) {
      part += Math.max(-1, Math.min(1, by / TURN));
      run += by / wide;
      rolled = (rolled + by / TURN) % 1;
      if (part >= 1) {
        part -= 1;
        at(first).low++;
        skip();
      } else if (part < 0) {
        refill();
        const band = at(first);
        if (band.low) band.low--;
        else band.high--;
        part += 1;
      }
    },
    /** Rolls the ball while its end runs by an angle, so that the end leaves it on the side where it is pulled. */
    roll(by: number, to: Point, seconds: number | null) {
      pull = long(to, 1);
      const { spot, axis } = wish();
      if (seconds === null) {
        start();
        for (let n = 0; n < 60; n++) {
          const pole = rotate(turned, at(first).pole);
          turned = spun(turned, plus([0, 0, 0], cross(pole, axis), way * 0.3));
          turned = spun(turned, plus([0, 0, 0], axis, dot(axis, cross(front(), spot)) * 0.3));
        }
        [foot, slip] = [front(), [0, 0, 0]];
        return;
      }
      const pole = rotate(turned, at(first).pole);
      const now = front();
      let goal = plus([0, 0, 0], pole, (-way * by) / seconds);
      // Only while the end runs. A ball that nobody pulls lies still.
      const awake = Math.min(1, Math.abs(by) / seconds / 0.6);
      goal = plus(goal, cross(pole, axis), way * 3.2 * awake);
      goal = plus(goal, cross(now, spot), 2.4 * awake);
      const quick = Math.sqrt(dot(goal, goal));
      if (quick > FASTEST) goal = long(goal, FASTEST);
      const ease = 1 - Math.exp(-seconds * 9);
      roll = plus(plus(roll, roll, -ease), goal, ease);
      if (!by && dot(roll, roll) < 1e-5) roll = [0, 0, 0];
      turned = spun(turned, plus([0, 0, 0], roll, seconds));
      slip = long(slip, Math.sqrt(dot(slip, slip)) * Math.exp(-seconds * 6));
      foot = long(plus(held(), slip, 1), 1);
    },
    still: () => dot(roll, roll) === 0,
    /** Where the end leaves the ball, and where it goes from there. Both for a radius of 1. */
    end(): { foot: Point; away: Point } {
      const pole = rotate(turned, at(first).pole);
      return { foot, away: long(plus(cross(pole, foot), pull, -0.7 * way), -way) };
    },
    /** How much has run off, in thicknesses of the yarn. */
    ran: () => run,
    /** The turns it has made, for the down on its outline. */
    rolled: () => rolled,
    wide: () => wide,
    /** Every band that can be seen, turned into space. */
    layers: () =>
      Array.from({ length: LAYERS }, (_, n) => {
        const band = at(first + n);
        return { ...band, index: first + n, u: rotate(turned, band.u), pole: rotate(turned, band.pole) };
      }),
    /** The part of the running winding that is gone, below zero when it comes off the other way round. */
    front: () => ({ part: part * way, begin }),
  };
}

export type Ball = ReturnType<typeof createBall>;
