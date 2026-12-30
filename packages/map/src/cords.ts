import { along, emptyRoute, type Route, route } from './curl.ts';
import type { Line } from './dew.ts';
import { find, read } from './measure.ts';
import { K, type Path, type Strands } from './strands.ts';
import { type Swing, swing, swinging } from './swing.ts';
import { type Bundle, chance } from './types.ts';
import { soft } from './vector.ts';

/** How far from the middle of the ball a cord begins, by what angle before it gets to its owner, and how much it still goes round. */
const UNDER = 0.34;
const EARLY = 1.5;
const ROUND = 1.35;
/** How much of it is still wound up in there, in radii of the ball. Its drops come to light at the end of that. */
const HIDDEN = 0.72;
/** Points of a route for every strand. */
const EACH = 32;

export type Cord = Swing & {
  bundle: Bundle;
  /** Strands it is drawn with, from the ball to its tip. */
  slots: number[];
  used: number;
  line: Line;
  /** How high its drops are. */
  z: number;
  /** Pixels from its tip that are not drawn out yet, and how long it will be: 0 as long as nobody has worked that out. */
  front: number;
  total: number;
  /** How it lies. */
  route: Route;
};

/**
 * One cord for every outside service: a yarn of its own, in its own colour, that was wound up in the same ball. It comes out
 * from under the ball the way the ball unwinds, runs under the long yarn and curls up at its end, where the files of that
 * service hang on it in the order they were asked for.
 */
export function createCords(strands: Strands) {
  let cords = new Map<string, Cord>();
  const spare: number[] = [];
  const path: Path = new Float32Array(K * 3);
  const run = new Float32Array(K);
  let middle = { x: 0, y: 0, z: 0, size: 1, table: 0 };
  /** It comes down from the ball to the table, and lies there until it is past the long yarn. From there it rises to its drops. */
  const height = ({ z, route }: Cord, s: number): number => {
    const { table, size } = middle;
    const falls = (middle.z - size * 0.42 - table) * (1 - soft(size * 0.3, size * 1.5, s));
    return table + falls + (z - table) * soft(route.stem * 0.6, route.stem, s);
  };
  const start = (bundle: Bundle): Cord => {
    const cord: Cord = {
      bundle,
      slots: [],
      used: 0,
      z: 0,
      front: 0,
      total: 0,
      route: emptyRoute(),
      ...swinging(bundle.x, bundle.y, bundle.curl.length, bundle.curl.pitch),
      line: {
        source: () => Math.max(0, cord.total - middle.size * HIDDEN),
        at(m) {
          const s = Math.max(0, cord.total - m);
          const [x, y] = along(cord.route, s);
          return [x, y, height(cord, s)];
        },
      },
    };
    return cord;
  };
  return {
    all: (): Iterable<Cord> => cords.values(),
    of: (owner: string): Cord | undefined => cords.get(owner),
    set(bundles: Bundle[]) {
      const next = new Map<string, Cord>();
      for (const bundle of bundles) {
        const cord = cords.get(bundle.owner) ?? start(bundle);
        cord.bundle = bundle;
        next.set(bundle.owner, cord);
      }
      for (const [owner, { slots }] of cords) if (!next.has(owner)) spare.push(...slots);
      cords = next;
    },
    /** A drop has arrived, and gives it a push. The yarn it hangs on feels that too. */
    push(owner: string, by: number) {
      const cord = cords.get(owner);
      if (cord) cord.swing += by * cord.bundle.side;
    },
    /** Moves every cord on towards its place. True while one is on its way. */
    move(seconds: number | null): boolean {
      let moves = false;
      for (const cord of cords.values()) {
        const { x, y, curl } = cord.bundle;
        if (seconds === null || !cord.used) Object.assign(cord, swinging(x, y, curl.length, curl.pitch));
        else if (swing(cord, cord.bundle, seconds)) moves = true;
      }
      return moves;
    },
    /** Works out where they lie, now that the ball is as large as it is. */
    lay(next: typeof middle, deep: number) {
      middle = next;
      for (const cord of cords.values()) {
        const { bundle, route: into, x, y, length, pitch, shake, peak } = cord;
        const angle = Math.atan2(bundle.y - middle.y, bundle.x - middle.x) - EARLY;
        const far = middle.size * UNDER;
        const from = [middle.x + Math.cos(angle) * far, middle.y + Math.sin(angle) * far] as const;
        const heading = [Math.cos(angle + ROUND), Math.sin(angle + ROUND)] as const;
        const curl = { length: Math.max(0, length), pitch };
        route(
          { from, heading, to: [x + cord.came[0], y + cord.came[1]], curl, side: bundle.side, shake, peak },
          into,
        );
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
