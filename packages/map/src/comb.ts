import type { Cord } from './cords.ts';
import { SPOTS } from './ripple.ts';
import type { Scene } from './scene.ts';
import { type Point, soft } from './vector.ts';

type See = (point: Point) => [x: number, y: number, near: number];
type Pair = [x: number, y: number];
const NONE: Pair = [0, 0];

/** Pixels around a pointer in which yarn is drawn to it, how much of the way it comes, and how much of the yarn does. */
const WIDE = 42;
const COMES = 0.85;
const LONG = 64;
/** The yarn on both sides holds such a short piece back, so it has to be drawn that much harder. */
const HARD = 2.4;
/** The same for the end of a cord with all its drops: they are heavier. */
const [ROOM, HEAVY, MOST] = [44, 0.16, 9];
/** Places looked at along a stem. */
const PLACES = 12;
/** Pixels at which yarn is pulled half as far as the hand that pulls it. The further, the harder. */
const STIFF = 240;

type Held = { x: number; y: number } & (
  | { what: 'yarn'; share: number }
  | { what: 'end'; cord: Cord }
  | { what: 'stem'; cord: Cord; at: number }
);

/** Yarn under a hand: it leans to a pointer that comes near and lies back behind it, and one that presses can pull at it. */
export function createComb({ rope, ripple, cords, thick }: Scene) {
  let held: Held | null = null;

  /** What a step on the screen is in space, there where `p` lies. */
  const under = (see: See, p: Point, dx: number, dy: number): Pair => {
    const [o, a, b] = [see(p), see([p[0] + 1, p[1], p[2]]), see([p[0], p[1] + 1, p[2]])];
    const [ax, ay, bx, by] = [a[0] - o[0], a[1] - o[1], b[0] - o[0], b[1] - o[1]];
    const area = ax * by - ay * bx;
    // Seen from the edge no step on the screen would be long enough.
    return Math.abs(area) < 0.2 ? [0, 0] : [(dx * by - dy * bx) / area, (dy * ax - dx * ay) / area];
  };
  /** Which way is to the side of a stem. */
  const aside = ({ line, total, route }: Cord): Pair => {
    const [a, b] = [line.at(total), line.at(total - route.stem)];
    const wide = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(a[1] - b[1]) / wide, (b[0] - a[0]) / wide];
  };
  const drawn = () => [...cords.all()].filter(({ used, total, front }) => used && total - front > 20);
  /** The place on its stem that is nearest on the screen, from 0 to 1. */
  const nearest = (cord: Cord, see: See, far: (x: number, y: number) => number) => {
    let best = { at: 0, far: 1e9 };
    const share = Math.min(1, (cord.total - cord.front) / cord.route.stem);
    for (let n = 1; n < PLACES; n++) {
      const at = (share * n) / PLACES;
      const [x, y] = see(cord.line.at(cord.total - at * cord.route.stem));
      const here = far(x, y);
      if (here < best.far) best = { at, far: here };
    }
    return best;
  };
  const middle = (cord: Cord): Point => [cord.x, cord.y, cord.z];

  return {
    /** Everything near the pointer leans a little to it. Without a pointer it all lies where it belongs. */
    lean(at: Pair | null, see: See) {
      ripple.lean(null);
      for (const cord of cords.all()) [cord.lean, cord.draws] = [0, NONE];
      if (!at || held) return;
      const [x, y] = at;
      const far = (px: number, py: number) => Math.hypot(px - x, py - y);
      const [whole, fed] = [rope.whole(), rope.fed()];
      /** The piece of yarn that is nearest, as it would lie by itself, and how far along that the pointer is. */
      let best = { far: WIDE, share: 0, by: NONE as Pair, p: null as Point | null };
      let before: Pair | null = null;
      for (let n = 0; n < SPOTS; n++) {
        const share = n / (SPOTS - 1);
        if (share * whole > fed) break;
        const [px, py, pz] = rope.at(share * whole);
        const [ox, oy] = ripple.at(share);
        const p: Point = [px - ox, py - oy, pz];
        const [sx, sy] = see(p);
        if (before) {
          const [dx, dy] = [sx - before[0], sy - before[1]];
          const t = ((x - before[0]) * dx + (y - before[1]) * dy) / (dx * dx + dy * dy || 1);
          const on = Math.max(0, Math.min(1, t));
          const by: Pair = [x - before[0] - dx * on, y - before[1] - dy * on];
          const here = Math.hypot(...by);
          if (here < best.far) best = { far: here, share: (n - 1 + on) / (SPOTS - 1), by, p };
        }
        before = [sx, sy];
      }
      let near: { cord: Cord; at: number; far: number } | null = null;
      for (const cord of drawn()) {
        const stem = nearest(cord, see, far);
        if (stem.far < Math.min(best.far, near?.far ?? WIDE)) near = { cord, ...stem };
        const [mx, my, size] = see(middle(cord));
        const off = far(mx, my) / size - cord.bundle.reach;
        if (off > ROOM) continue;
        const [wx, wy] = under(see, middle(cord), x - mx, y - my);
        const much = HEAVY * (1 - soft(0, ROOM, off));
        const fits = Math.min(1, MOST / (Math.hypot(wx, wy) * much || 1));
        cord.draws = [wx * much * fits, wy * much * fits];
      }
      /** Yarn right under the pointer stays there, and what is too far away does not come at all. */
      const much = (off: number) => COMES * (1 - (off / WIDE) ** 2) ** 2;
      if (near) {
        const { cord } = near;
        const p = cord.line.at(cord.total - near.at * cord.route.stem);
        const [sx, sy] = see(p);
        const [wx, wy] = under(see, p, x - sx, y - sy);
        const [nx, ny] = aside(cord);
        cord.lean = (wx * nx + wy * ny + cord.shake) * much(near.far);
        cord.peak += (Math.max(0.2, near.at) - cord.peak) * 0.3;
      } else if (best.p) {
        const [wx, wy] = under(see, best.p, ...best.by);
        const [come, step] = [much(best.far), whole / (SPOTS - 1)];
        ripple.lean((wish) => {
          for (let n = 0; n < SPOTS; n++) {
            const share = come * HARD * Math.exp(-((((n - best.share * (SPOTS - 1)) * step) / LONG) ** 2));
            [wish[n * 2], wish[n * 2 + 1]] = [wx * share, wy * share];
          }
        });
      }
    },
    /** A hand closes on whatever lies there, no further away than `reach`. True if it has hold of something. */
    take(x: number, y: number, reach: number, see: See): boolean {
      const far = (px: number, py: number) => Math.hypot(px - x, py - y);
      held = null;
      let best = reach;
      for (const cord of drawn()) {
        const [mx, my, near] = see(middle(cord));
        const end = far(mx, my) - cord.bundle.reach * near;
        const stem = nearest(cord, see, far);
        if (Math.min(end, stem.far) >= best) continue;
        best = Math.min(end, stem.far);
        held =
          end <= stem.far || stem.at > 0.86
            ? { x: 0, y: 0, what: 'end', cord }
            : { x: 0, y: 0, what: 'stem', cord, at: stem.at };
      }
      const whole = rope.whole();
      for (let n = 0; n < SPOTS; n++) {
        const share = n / (SPOTS - 1);
        if (share * whole > rope.fed()) break;
        const [sx, sy] = see(rope.at(share * whole));
        const off = far(sx, sy) - thick() * 0.7;
        if (off >= best) continue;
        best = off;
        held = { x: 0, y: 0, what: 'yarn', share };
      }
      return held !== null;
    },
    /** The hand moves on. True while it holds something. */
    pull(dx: number, dy: number, see: See): boolean {
      if (!held) return false;
      const at = held.what === 'yarn' ? rope.at(held.share * rope.whole()) : middle(held.cord);
      const [wx, wy] = under(see, at, dx, dy);
      held.x += wx;
      held.y += wy;
      const gives = 1 / (1 + Math.hypot(held.x, held.y) / STIFF);
      const [px, py] = [held.x * gives, held.y * gives];
      if (held.what === 'yarn') ripple.hold(held.share, px * 0.8, py * 0.8);
      else if (held.what === 'end') held.cord.held = [px, py];
      else {
        const [nx, ny] = aside(held.cord);
        held.cord.bow = px * nx + py * ny;
        held.cord.peak = held.at;
      }
      return true;
    },
    /** Lets go, and all that was pulled goes back to its place. */
    letGo() {
      if (held?.what === 'yarn') ripple.letGo();
      else if (held) [held.cord.held, held.cord.bow, held.cord.loose] = [null, null, 1];
      held = null;
    },
  };
}
