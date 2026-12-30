import { BEGIN } from './coil.ts';
import { DYES } from './dye.ts';
import { chance } from './types.ts';
import { cross, dot, long, type Matrix, NONE, type Point, plus, rotate, spun, unrotate } from './vector.ts';

/** Bands that are drawn, from the outermost inwards. Under the last one everything is wool. */
export const LAYERS = 30;
/** How thick the yarn is on a whole ball with a radius of 1. It stays that thick while the ball gets smaller. */
export const THREAD = 0.05;
const TURN = Math.PI * 2;
/** On a ball that lies still the yarn goes round this axis: nearly the way one looks, so that it crosses the front below and the back above. */
const AXIS: Point = long([0.1, 0.52, -0.85], 1);
/** Radians a second at most that a pointer rolls the ball, and how soon it stops by itself. */
const ROLLS = 2.6;
const STOPS = 2.1;
/** Radians a second at most that the ball tumbles to bring its next band under the running end. It is no wheel. */
const TUMBLE = 2.2;

/** Bands of raw wool that lie on the outside. They are what a hand pulls off, and every colour lies under them. */
export const BANDS = 5;

/** Windings that a hand laid side by side, all of one yarn: `yarn` says which, as in `yarns`. */
type Band = { u: Point; q: Point; pole: Point; lean: number; threads: number; yarn: number };

function lay(index: number): Band {
  const name = `band${index}`;
  const [turn, tilt] = [chance(name, 2) * TURN, chance(name, 3) * 2 - 1];
  const wide = Math.sqrt(1 - tilt * tilt);
  const pole: Point = [Math.cos(turn) * wide, tilt, Math.sin(turn) * wide];
  const u = long(cross(pole, [0.31, 0.8, 0.52]), 1);
  // The yarn that leaves the ball goes on in the middle one of its windings.
  const outer = index <= BANDS;
  const threads = outer ? 3 + 2 * Math.floor(chance(name, 6) * 2) : 3 + Math.floor(chance(name, 6) * 3);
  // Now and then raw wool again, and never the same colour twice in a row.
  const yarn = outer || index % 5 === 0 ? 0 : 1 + ((index * 3) % DYES);
  return { u, q: cross(pole, u), pole, lean: outer ? 0 : (chance(name, 9) - 0.5) * 0.6, threads, yarn };
}

/** Where the yarn leaves the ball, which way it runs on round it from there, and what it goes round. All for a radius of 1. */
export type Leaves = { foot: Point; on: Point; pole: Point };
/** By what angle the yarn is in the air between the table and the ball. */
const LIFT = 1.3;

/** The place on the ball, in the ring the yarn runs off, that is seen in a direction. */
const spot = (angle: number): Point => {
  const [x, y] = [Math.cos(angle), Math.sin(angle)];
  return long([x, y, -(AXIS[0] * x + AXIS[1] * y) / AXIS[2]], 1);
};
/** How it leaves a ball that lies still: from its front, low on the right. */
export const REST: Leaves = {
  foot: spot(BEGIN - LIFT),
  on: cross(AXIS, spot(BEGIN - LIFT)),
  pole: AXIS,
};

/**
 * The ball of yarn. It is nothing but bands of windings over each other: what comes off is really gone, and what lay under
 * it is seen. The place where the yarn leaves it goes round the ball and strips one band after the other.
 */
export function createBall() {
  const bands = new Map<number, Band>();
  const at = (index: number): Band => {
    const band = bands.get(index) ?? lay(index);
    bands.set(index, band);
    return band;
  };
  let first = 0;
  /** How much of the outermost band is gone, where that began, and which way round it comes off. */
  let [part, begin, way] = [0, 0, 1];
  let turned: Matrix = NONE;
  let { foot, on, pole }: Leaves = REST;
  /** How much yarn there is from its free end up to the ball, in thicknesses. */
  let ran = 0;
  let roll: Point = [0, 0, 0];
  /** The way a hand has set it rolling. */
  let hand: Point = [0, 0, 0];
  let rolled = 0;
  /** How thick the yarn is on the ball as it is now. */
  let wide = THREAD;

  /** The end of the band that is being stripped now lies where the yarn leaves the ball. */
  const start = () => {
    const { u, q, pole: own } = at(first);
    const near = unrotate(turned, foot);
    way = dot(rotate(turned, own), pole) < 0 ? -1 : 1;
    begin = Math.atan2(dot(q, near), dot(u, near)) - way * part * TURN;
  };
  const end = (): Point => {
    const { u, q } = at(first);
    const angle = begin + way * part * TURN;
    return rotate(turned, plus(long(u, Math.cos(angle)), q, Math.sin(angle)));
  };
  start();
  /** Brings the band that the yarn comes from under the running end, so that one goes on in the other. */
  const tumble = (pull: number, seconds: number) => {
    const late = dot(pole, cross(end(), foot));
    let goal = plus(
      plus([0, 0, 0], pole, late * 2.4),
      cross(rotate(turned, at(first).pole), pole),
      way * 1.5,
    );
    if (dot(goal, goal) > TUMBLE * TUMBLE) goal = long(goal, TUMBLE);
    const ease = 1 - Math.exp(-seconds * 5);
    roll = plus(plus(roll, roll, -ease), goal, pull * ease);
  };
  /** Turns it by what a hand still has it doing. */
  const drift = (seconds: number) => {
    turned = spun(turned, plus([0, 0, 0], hand, seconds));
    rolled = (rolled - (hand[2] * seconds) / TURN) % 1;
    hand = plus([0, 0, 0], hand, Math.exp(-seconds * STOPS));
    if (dot(hand, hand) < 1e-4) hand = [0, 0, 0];
  };

  return {
    /** A pointer moves over it, in radii a second, and takes its windings along. */
    roll(x: number, y: number) {
      hand = plus(plus([0, 0, 0], hand, 0.75), [-y, x, (x - y) * 0.1], 0.25);
      if (dot(hand, hand) > ROLLS * ROLLS) hand = long(hand, ROLLS);
    },
    /** The yarn stays as thick as it is, so on a smaller ball a winding is wider. */
    size(share: number) {
      wide = THREAD / Math.max(0.1, share);
    },
    /** The yarn runs on round the ball by an angle, and as much as leaves it is still there. For a ball nobody takes apart. */
    slide(by: number) {
      begin += way * by;
    },
    /** Strips the outermost band by an angle. Below zero it is wound up again. */
    run(by: number) {
      for (let left = by / TURN; left; ) {
        const step = Math.max(-1, Math.min(1, left));
        left -= step;
        part += step;
        // Many small steps never add up to a whole band, and a band that is nearly gone looks like one that was cut.
        if (Math.abs(part - Math.round(part)) < 1e-6) part = Math.round(part);
        if (part >= 0 && part < 1) continue;
        const back = part < 0;
        first += back ? -1 : 1;
        part += back ? 1 : -1;
        start();
      }
    },
    /** So much yarn has left it by now, in thicknesses. */
    runs(far: number) {
      ran = far;
    },
    /** The yarn leaves the ball like this now, and the ball itself was turned under it by `spin`. */
    turn(next: Leaves, spin: number, seconds: number | null): boolean {
      // Its own yarn holds the ball, so it turns along with the way that leaves it.
      const carry = (p: Point): Point =>
        plus(plus(long(next.foot, dot(p, foot)), next.on, dot(p, on)), next.pole, dot(p, pole));
      if (next.foot !== foot)
        turned = spun([carry(turned[0]), carry(turned[1]), carry(turned[2])], [0, 0, 0]);
      ({ foot, on, pole } = next);
      if (seconds === null) {
        start();
        const askew = cross(rotate(turned, at(first).pole), pole);
        const sine = Math.sqrt(dot(askew, askew));
        if (sine) turned = spun(turned, long(askew, way * Math.asin(Math.min(1, sine))));
        start();
        return false;
      }
      tumble(1, seconds);
      turned = spun(turned, plus(plus([0, 0, 0], roll, seconds), pole, spin));
      rolled = (rolled - (roll[2] * seconds + pole[2] * spin) / TURN) % 1;
      drift(seconds);
      return true;
    },
    /** Lets it come to rest. False once it lies still. */
    rest(seconds: number): boolean {
      // Its own yarn holds it: a hand can push it, and then it comes back to where the yarn runs off straight.
      tumble(Math.max(0, 1 - dot(hand, hand)), seconds);
      if (dot(roll, roll) < 1e-4) roll = [0, 0, 0];
      turned = spun(turned, plus([0, 0, 0], roll, seconds));
      drift(seconds);
      return dot(roll, roll) + dot(hand, hand) > 0;
    },
    end: (): Leaves => ({ foot, on, pole }),
    /** The last winding of all, which lies on top. The yarn on the table goes on in it: that is how one sees that they are one. */
    ring: () => ({ index: 0, u: foot, pole, lean: 0, threads: 1, yarn: 0, ran }),
    /** The turns it has made, for the down on its outline. */
    rolled: () => rolled,
    wide: () => wide,
    /** Every band that can be seen, turned into space. */
    layers: () =>
      Array.from({ length: LAYERS }, (_, n) => {
        const band = at(first + n);
        return { ...band, index: first + n, u: rotate(turned, band.u), pole: rotate(turned, band.pole) };
      }),
    /** The part of the outermost band that is gone, below zero when it comes off the other way round. */
    front: () => ({ part: part * way, begin }),
  };
}

export type Ball = ReturnType<typeof createBall>;
