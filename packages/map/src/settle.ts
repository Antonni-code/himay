import type { Ball } from './ball.ts';
import { drift, laid } from './cord.ts';
import { middle } from './homes.ts';
import { type Now, pullsOf, stonesOf } from './pulls.ts';
import { push } from './push.ts';

/** Everything is simply there, as if it had been given all the time it needs. */
export function settle(
  now: Now,
  open: { ball: Ball; x: number; y: number } | null,
  parent: (ball: Ball) => Ball,
) {
  const { balls, area, whole, front } = now;
  const site = balls[0] as Ball;
  const [x, y] = whole ? [0, 0] : middle(area);
  Object.assign(site, { x, y, vx: 0, vy: 0 });
  if (open?.ball.self) [open.x, open.y] = [x, y];
  for (const ball of balls.slice(1)) {
    if (!ball.files) ball.cord = null;
    if (!ball.cord || ball === open?.ball) continue;
    Object.assign(ball, { x: ball.home[0] * area.w, y: ball.home[1] * area.h, vx: 0, vy: 0 });
  }
  const way = { hand: null, held: null, w: area.w, h: area.h };
  for (let n = 0; n < 50; n++) push(balls, pullsOf(now), way, 1 / 30);
  const loose = balls.filter(({ cord }) => cord);
  const stones = front ? stonesOf(front) : [];
  for (const ball of loose) {
    const root = parent(ball);
    ball.root = { x: root.x, y: root.y, fixed: true };
    ball.cord = laid(root, ball);
    ball.slack = 0;
    const ends = { from: root, to: ball, balls: loose, skip: [ball, root], stones };
    for (let n = 0; n < 14; n++) drift(ball, ends, null, 1 / 30, 6);
  }
}
