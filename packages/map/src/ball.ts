import { dyes } from './dye.ts';
import type { Leak, Mark } from './types.ts';
import { AXES, type Axes, rnd, TAU, turn, type V3 } from './vec.ts';
import { BIG, COMPANY, SITE, sizeOf, type Winding } from './wind.ts';

/** One point of a loose yarn: where it is and where it was. */
export type Point = { x: number; y: number; px: number; py: number };

/** The site, or one company, as the ball that its files are wound into. */
export type Ball = {
  owner: string;
  /** The site itself. It is always there. */
  self: boolean;
  /** Its number among the dyes. -1 for the site. */
  dye: number;
  winding: Winding;
  /** All its files, in the order in which they were asked for, and where the pin of each one is stuck. */
  marks: Mark[];
  spots: V3[];
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** How large it is now, and how large it is on its way to be. */
  r: number;
  goal: number;
  /** How far a hand has lifted it off the table. */
  up: number;
  axes: Axes;
  /** What it turns around while yarn runs on or off. */
  spin: V3;
  /** Where it lives on the table: from -0.5 to 0.5 across and up. */
  home: [number, number];
  /** Files that are here so far, their weight, and the worst they do. */
  files: number;
  bytes: number;
  leak: Leak;
  /** The yarn from another ball to this one. Null while it is still part of that one. */
  cord: Point[] | null;
  slack: number;
  /** Whose ball that yarn comes from, null for the site's. Where it is fixed, and if it has got there yet. */
  from: string | null;
  root: { x: number; y: number; fixed: boolean };
  /** Out of the light, because something else is looked at. */
  dim: number;
  /** All of it has turned out to be its own: the dyes of the others fade. */
  plain: number;
  /** How far each pin is stuck in, by the id of its mark. */
  pins: Map<string, number>;
  /** Where a finger is on it, how far that parts its yarn, and how deep it is pressed in. */
  tip: V3;
  parted: number;
  sunk: number;
};

/** Pins sit evenly on a ball: a few where they are all seen at once, many all around it. */
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
export function spotsOf(many: number): V3[] {
  const part = Math.min(1, 0.3 + many / 28);
  return Array.from({ length: many }, (_, n) => {
    const y = 1 - ((n + 0.5) / many) * 2 * part;
    const wide = Math.sqrt(1 - y * y);
    return [Math.cos(n * GOLDEN) * wide, y, Math.sin(n * GOLDEN) * wide];
  });
}

/** Numbers that are always the same for a name, so a page always looks the same. */
export function chance(name: string, salt = 0): number {
  let hash = 2166136261 ^ salt;
  for (let at = 0; at < name.length; at++) hash = Math.imul(hash ^ name.charCodeAt(at), 16777619);
  hash = Math.imul(hash ^ (hash >>> 15), 2246822507);
  return ((hash ^ (hash >>> 13)) >>> 0) / 4294967296;
}

export function createBall(owner: string, self: boolean): Ball {
  const seed = chance(owner);
  const lying = turn(turn(AXES, [0.3, 1, 0.2], seed * TAU), [1, 0, 0.4], rnd(seed * 9) * TAU);
  return {
    owner,
    self,
    dye: -1,
    winding: self ? SITE : COMPANY,
    marks: [],
    spots: [],
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    r: self ? BIG : 1,
    goal: self ? BIG : 1,
    up: 0,
    axes: self ? AXES : lying,
    spin: [0, 0, 1],
    home: [0, 0],
    files: 0,
    bytes: 0,
    leak: null,
    cord: null,
    slack: 0,
    from: null,
    root: { x: 0, y: 0, fixed: true },
    dim: 0,
    plain: 0,
    pins: new Map(),
    tip: [0, 0, 1],
    parted: 0,
    sunk: 0,
  };
}

/** Deals the files out to the balls they belong to. Balls that were there stay what and where they are. */
export function deal(old: Ball[], marks: Mark[]): Ball[] {
  const site = old[0] ?? createBall('', true);
  const known = new Map(old.slice(1).map((ball) => [ball.owner, ball]));
  const [own, others] = [marks.filter(({ self }) => self), marks.filter(({ self }) => !self)];
  site.owner = own[0]?.owner ?? site.owner;
  const order = dyes(others);
  const balls = [site, ...[...order.keys()].map((owner) => known.get(owner) ?? createBall(owner, false))];
  const by = new Map(balls.slice(1).map((ball) => [ball.owner, [] as Mark[]]));
  for (const mark of others) by.get(mark.owner)?.push(mark);
  for (const [at, ball] of balls.entries()) {
    ball.dye = at - 1;
    ball.marks = (at ? (by.get(ball.owner) ?? []) : own).sort((a, b) => a.start - b.start);
    if (ball.spots.length !== ball.marks.length) ball.spots = spotsOf(ball.marks.length);
  }
  return balls;
}

/** What has come in up to a moment of the load. A file weighs something once it is here. */
export function weigh(ball: Ball, time: number): void {
  [ball.files, ball.bytes, ball.leak] = [0, 0, null];
  for (const { start, end, bytes, members, leak } of ball.marks) {
    if (start > time) break;
    ball.files += members.length;
    if (end !== null && end <= time) ball.bytes += bytes;
    if (leak && ball.leak !== 'confirmed') ball.leak = leak;
  }
}
/** The size that a company's ball has with what is in it so far. */
export const fullOf = (ball: Ball) => sizeOf(ball.bytes);
