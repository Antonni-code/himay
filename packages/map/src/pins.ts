import type { Ball } from './ball.ts';
import type { Eye } from './eye.ts';
import type { Sight } from './table.ts';
import type { Mark } from './types.ts';
import { add, clamp, cross, dot, ease, norm, outward, soft, turn, type V3 } from './vec.ts';

/** Straight at whoever looks. */
const FRONT = norm([-0.1, -0.5, 0.9]);
/** Around here the first pins of a ball sit. */
const TOP: V3 = [0, 1, 0];

export type Pin = {
  mark: Mark;
  ball: Ball;
  foot: V3;
  head: V3;
  /** How large its head is. */
  r: number;
};

/** Pins go in one after the other, and come out faster. Says if one is still on its way. */
export function stick(ball: Ball, { hot, faced, time }: Sight, open: boolean, dt: number | null): boolean {
  let moves = false;
  const many = ball.marks.length;
  for (const [n, { id, start }] of ball.marks.entries()) {
    const wanted = start <= time && (open || hot?.has(id) || faced === id);
    let now = ball.pins.get(id);
    if (!wanted && now === undefined) continue;
    if (wanted && now === undefined) now = -Math.min(0.045, 0.9 / many) * n * 3.4;
    const goal = wanted ? 1 : 0;
    const next = dt === null ? goal : clamp((now ?? 0) + (wanted ? 3.4 : -6) * dt, -4, 1);
    if (next !== goal) moves = true;
    if (!wanted && next <= 0) ball.pins.delete(id);
    else ball.pins.set(id, next);
  }
  for (const id of ball.pins.keys()) if (!ball.marks.some((mark) => mark.id === id)) ball.pins.delete(id);
  return moves;
}

/** Turns a ball until what somebody asks for is in front: a file, a leak, or where its first files are. */
export function face(ball: Ball, { hot, faced }: Sight, open: boolean, dt: number | null): boolean {
  let at = ball.marks.findIndex(({ id }) => id === faced);
  if (at < 0 && hot) at = ball.marks.findIndex(({ id }) => hot.has(id));
  if (at < 0 && open) at = ball.marks.findIndex(({ leak }) => leak === 'confirmed');
  const spot = ball.spots[at] ?? (open && ball.marks.length ? TOP : null);
  if (!spot) return false;
  const now = outward(ball.axes, spot);
  const off = Math.acos(clamp(dot(now, FRONT), -1, 1));
  if (off < 0.02) return false;
  const axis = cross(now, FRONT);
  ball.axes = turn(
    ball.axes,
    Math.hypot(...axis) < 1e-3 ? [1, 0, 0] : axis,
    off * (dt === null ? 1 : ease(5, dt)),
  );
  return true;
}

/** Heavier files have larger heads, but never so large that they hide the next one. */
function headOf({ bytes }: Mark, ball: Ball): number {
  const heavy = clamp(Math.log1p(bytes / 1024) / Math.log1p(3000));
  const room = 0.42 * Math.sqrt((4 * Math.PI) / Math.max(6, ball.marks.length));
  return Math.max(0.36, Math.min(0.115 + 0.095 * heavy, room) * ball.r);
}

/** Where all pins are that can be seen. */
export function pinsOf(ball: Ball, faced: string | null, over: string | null): Pin[] {
  if (!ball.pins.size) return [];
  const middle: V3 = [ball.x, ball.y, ball.r + ball.up * 1.1];
  return ball.marks.flatMap((mark, n) => {
    const now = ball.pins.get(mark.id) ?? 0;
    if (now <= 0) return [];
    const way = outward(ball.axes, ball.spots[n] as V3);
    const picked = mark.id === faced || mark.id === over;
    const r = headOf(mark, ball) * (picked ? 1.3 : 1);
    // It comes from outside and is pushed in up to its head.
    const far = ball.r + r * (picked ? 2.1 : 1.35) + (1 - soft(0, 1, now)) * ball.r * 0.9;
    return [
      {
        mark,
        ball,
        foot: add(middle, way, ball.r * 0.7),
        head: add(middle, way, far),
        r: r * clamp(now * 3),
      },
    ];
  });
}

/** The pin under a point of the screen, no further away than `reach`. Pins behind their ball do not count. */
export function pinAt(pins: Pin[], eye: Eye, x: number, y: number, reach: number): Pin | null {
  let [best, least]: [Pin | null, number] = [null, reach];
  for (const pin of pins) {
    const out = add(pin.head, [pin.ball.x, pin.ball.y, pin.ball.r + pin.ball.up * 1.1], -1);
    if (dot(out, add(eye.at, pin.head, -1)) < 0) continue;
    const [px, py, size] = eye.see(pin.head);
    const far = Math.max(0, Math.hypot(px - x, py - y) - pin.r * size);
    if (far < least) [best, least] = [pin, far];
  }
  return best;
}

/** The ball under a point of the screen. Small ones have room around them, and come before large ones they lie on. */
export function ballUnder(balls: Ball[], eye: Eye, x: number, y: number): Ball | null {
  let [best, least]: [Ball | null, number] = [null, Number.POSITIVE_INFINITY];
  for (const ball of balls) {
    if (!ball.self && !ball.cord) continue;
    const [bx, by, size] = eye.see([ball.x, ball.y, ball.r + ball.up * 1.1]);
    let far = Math.hypot(bx - x, by - y) - Math.max(ball.r * 1.05 * size, 22);
    if (far >= 0) continue;
    if (ball.r < 5) far -= 99;
    if (far < least) [best, least] = [ball, far];
  }
  return best;
}
