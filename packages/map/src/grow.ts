import type { Ball } from './ball.ts';
import { coiled } from './cord.ts';
import { type Area, homeFor, placeOf } from './homes.ts';
import { add, clamp, ease, mix, norm, outward, turn } from './vec.ts';
import { goneAt } from './wind.ts';

/** Who asked for a company first. While somebody looks at contacts its yarn comes from there. */
export const asker = (ball: Ball, balls: Ball[]): string | null => {
  const by = ball.marks[0]?.parent;
  const owner = by && balls.find(({ marks }) => marks.some(({ id }) => id === by));
  return owner && owner !== ball && !owner.self ? owner.owner : null;
};

/** The end of a yarn that has to go to another ball slides there over the table. */
export function tie({ root }: Ball, to: Ball, dt: number) {
  const much = root.fixed ? 1 : ease(8, dt);
  [root.x, root.y] = [mix(root.x, to.x, much), mix(root.y, to.y, much)];
  root.fixed ||= Math.hypot(root.x - to.x, root.y - to.y) < to.r * 0.5;
}

/** Grows or shrinks, and turns round the thread that runs on or off. Says if it did. */
export function grow(ball: Ball, full: number, dt: number | null): boolean {
  ball.goal = full;
  if (dt === null) ball.r = full;
  const by = clamp(full - ball.r, -(dt ?? 0) * (ball.self ? 2.2 : 6), (dt ?? 0) * (ball.self ? 7 : 3));
  if (Math.abs(by) < 1e-4) return false;
  ball.r += by;
  const { poles, threads } = ball.winding;
  const band = poles[Math.floor(goneAt(ball.winding, ball.r) / threads)] ?? ball.spin;
  ball.spin = norm(add(ball.spin, outward(ball.axes, band), 6 * (dt ?? 0)));
  ball.axes = turn(ball.axes, ball.spin, Math.sign(by) * Math.min(5.5 * (dt ?? 0), Math.abs(by) * 9));
  return true;
}

/** The first yarn of a company leaves the site and starts to roll itself up on the way to its place. */
export function start(ball: Ball, balls: Ball[], area: Area) {
  const { x, y, r } = balls[0] as Ball;
  ball.home = homeFor(
    ball,
    balls.filter(({ cord }) => cord),
    area,
  );
  const [hx, hy] = placeOf(ball.home, area);
  const way = Math.atan2(hy - y, hx - x);
  [ball.x, ball.y] = [x + Math.cos(way) * r * 0.8, y + Math.sin(way) * r * 0.8];
  [ball.vx, ball.vy, ball.r, ball.slack, ball.dim] = [Math.cos(way) * 42, Math.sin(way) * 42, 1, 0, 0];
  ball.cord = coiled(ball.x, ball.y);
  ball.root = { x, y, fixed: true };
}
