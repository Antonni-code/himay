import { BEGIN, TURN } from './coil.ts';
import { along, emptyRoute, type Route, route } from './curl.ts';
import type { Line } from './dew.ts';
import { find, read } from './measure.ts';
import type { Rope } from './rope.ts';
import { K, type Path, type Strands } from './strands.ts';
import { type Bundle, chance } from './types.ts';
import { soft } from './vector.ts';

/** Pixels that a drop runs along the long yarn before its own cord takes it over. */
const RUN = 130;
/** By what angle a cord leaves the yarn before it gets to its owner. */
const EARLY = 0.5;
/** Points of a route for every strand. */
const EACH = 32;
/** How a cord swings when a drop arrives on it. */
const FIRM = 480;
const CALMS = 8;
const MOVES = 42;

export type Cord = {
  bundle: Bundle;
  /** Strands it is drawn with, from the yarn to its tip. */
  slots: number[];
  used: number;
  line: Line;
  /** Where the middle of its drops is by now, and how much of its end is curled up. */
  x: number;
  y: number;
  z: number;
  /** Pixels from its tip that are not drawn out yet, and how long it will be: 0 as long as nobody has worked that out. */
  front: number;
  total: number;
};
type Inner = Cord & {
  route: Route;
  goes: [x: number, y: number, length: number];
  length: number;
  pitch: number;
  /** Which time round the yarn it leaves, when that goes round several times. Below 0 until the yarn lies there. */
  pass: number;
  shake: number;
  swing: number;
  root: number;
};

/**
 * One cord for every outside service. It is a ply of the long yarn: it leaves the outermost turn in the direction in which
 * that lies, bows over and curls up at its end, where the files of that service hang on it in the order they were asked for.
 */
export function createCords(strands: Strands, rope: Rope) {
  let cords = new Map<string, Inner>();
  const spare: number[] = [];
  const path: Path = new Float32Array(K * 3);
  const run = new Float32Array(K);
  let middle = { x: 0, y: 0, wide: 1, high: 1, table: 0 };
  /** It rises from the table to where its drops are. */
  const height = ({ z, route }: Inner, s: number): number =>
    middle.table + (z - middle.table) * soft(0, route.stem, s);
  const start = (bundle: Bundle): Inner => {
    const cord: Inner = {
      bundle,
      slots: [],
      used: 0,
      x: bundle.x,
      y: bundle.y,
      z: 0,
      front: 0,
      total: 0,
      route: emptyRoute(),
      goes: [0, 0, 0],
      ...bundle.curl,
      pass: -1,
      shake: 0,
      swing: 0,
      root: 0,
      line: {
        source: () => cord.total + RUN,
        at(m) {
          if (m > cord.total) return rope.at(cord.root + m - cord.total);
          const s = cord.total - m;
          const [x, y] = along(cord.route, s);
          return [x, y, height(cord, s)];
        },
      },
    };
    return cord;
  };
  /** The angle at which it leaves the yarn, the first time that comes by there. */
  const angle = ({ bundle }: Inner): number => {
    const to = Math.atan2((bundle.y - middle.y) / middle.high, (bundle.x - middle.x) / middle.wide);
    return (((to - EARLY - BEGIN) % TURN) + TURN) % TURN;
  };
  /** The outermost turn there is by now. A yarn that has not come that far yet carries the cord on its end. */
  const outermost = (cord: Inner): number =>
    Math.max(0, Math.floor((rope.reached() - 0.2 - angle(cord)) / TURN));

  return {
    all: (): Iterable<Cord> => cords.values(),
    of: (owner: string): Cord | undefined => cords.get(owner),
    set(bundles: Bundle[]) {
      const next = new Map<string, Inner>();
      for (const bundle of bundles) {
        const cord = cords.get(bundle.owner) ?? start(bundle);
        cord.bundle = bundle;
        next.set(bundle.owner, cord);
      }
      for (const [owner, { slots }] of cords) if (!next.has(owner)) spare.push(...slots);
      cords = next;
    },
    /** A drop has arrived, and gives it a push. */
    push(owner: string, by: number) {
      const cord = cords.get(owner);
      if (cord) cord.swing += by * cord.bundle.side;
    },
    /** Moves every cord on towards its place. True while one is on its way. */
    move(seconds: number | null): boolean {
      let moves = false;
      for (const cord of cords.values()) {
        const { bundle, goes } = cord;
        const goal = [bundle.x, bundle.y, bundle.curl.length] as const;
        const pass = outermost(cord);
        if (seconds === null || !cord.used) {
          [cord.x, cord.y, cord.length] = goal;
          [goes[0], goes[1], goes[2]] = [0, 0, 0];
          [cord.pitch, cord.pass, cord.shake, cord.swing] = [bundle.curl.pitch, -1, 0, 0];
          continue;
        }
        const now = [cord.x, cord.y, cord.length] as [number, number, number];
        const steps = Math.ceil(seconds / 0.014);
        const h = seconds / steps;
        for (let n = 0; n < steps; n++) {
          for (const i of [0, 1, 2] as const) {
            goes[i] += (MOVES * (goal[i] - now[i]) - 2 * Math.sqrt(MOVES) * goes[i]) * h;
            now[i] += goes[i] * h;
          }
          cord.swing -= (FIRM * cord.shake + CALMS * cord.swing) * h;
          cord.shake += cord.swing * h;
        }
        [cord.x, cord.y, cord.length] = now;
        cord.pitch += (bundle.curl.pitch - cord.pitch) * (1 - Math.exp(-seconds * 6));
        cord.pass += (pass - cord.pass) * (1 - Math.exp(-seconds * 7));
        if (Math.abs(pass - cord.pass) < 0.004) cord.pass = pass;
        if (Math.abs(cord.shake) + Math.abs(cord.swing) * 0.05 < 0.12) [cord.shake, cord.swing] = [0, 0];
        const far = Math.abs(goal[0] - now[0]) + Math.abs(goal[1] - now[1]) + Math.abs(goal[2] - now[2]);
        const off = far + Math.hypot(...goes) * 0.1;
        if (off > 0.4 || cord.shake || cord.pass !== pass) moves = true;
      }
      return moves;
    },
    /** Works out where they lie, now that the yarn lies where it does. */
    lay(next: typeof middle, deep: number) {
      middle = next;
      for (const cord of cords.values()) {
        const first = angle(cord);
        if (cord.pass < 0) cord.pass = outermost(cord);
        const [inner, outer] = [Math.floor(cord.pass), Math.ceil(cord.pass)];
        const [a, b] = [rope.beside(first + inner * TURN), rope.beside(first + outer * TURN)];
        const t = soft(0, 1, cord.pass - inner);
        const { bundle, route: into, x, y, length, pitch, shake } = cord;
        const from = [a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t] as const;
        const curl = { length: Math.max(0, length), pitch };
        const { heading, m } = t > 0.5 ? b : a;
        route({ from, heading, to: [x, y], curl, side: bundle.side, shake }, into);
        cord.root = m;
        cord.total = into.length[into.count - 1] as number;
        cord.z = chance(bundle.owner, 8) * deep;
      }
    },
    /** Hands a cord to its strands, drawn out as far as `front` pixels before its tip. */
    pose(owner: string, front: number) {
      const cord = cords.get(owner);
      if (!cord) return;
      cord.front = front;
      const { route: way, total, slots } = cord;
      const drawn = total - front;
      cord.used = 0;
      if (drawn < 1) return;
      const end = find(way.length, way.count, drawn);
      cord.used = Math.ceil(end / EACH);
      while (slots.length < cord.used) slots.push(spare.pop() ?? strands.add());
      for (let part = 0; part < cord.used; part++) {
        const slot = slots[part] as number;
        for (let k = 0; k < K; k++) {
          const i = (end * (part * (K - 1) + k)) / (cord.used * (K - 1));
          const s = read(way.length, 1, 0, i);
          path[k * 3] = read(way.points, 2, 0, i);
          path[k * 3 + 1] = read(way.points, 2, 1, i);
          path[k * 3 + 2] = height(cord, s);
          run[k] = drawn - s;
        }
        strands.lay(slot, path);
        strands.settle(slot);
        strands.measure(slot, run);
      }
    },
  };
}

export type Cords = ReturnType<typeof createCords>;
