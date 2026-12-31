import type { Ball } from './ball.ts';
import { type Area, aside, middle, placeOf, type Rect } from './homes.ts';
import type { Pull } from './push.ts';
import type { Sight } from './table.ts';

/** The ball that is looked at closely, where it stays, and what is seen around it. */
export type Front = { ball: Ball; x: number; y: number; seen: Rect };
export type Now = {
  balls: Ball[];
  area: Area;
  sight: Sight;
  /** Nothing is out yet. */
  whole: boolean;
  front: Front | null;
  /** How far the site has rolled on its round while nobody has come in. */
  around: number;
  /** How far a hand has rolled the whole ball out of its place. */
  lean: [number, number];
};

/** Where every ball wants to be, and how much it wants that. */
export function pullsOf({ balls, area, sight, whole, front, around, lean }: Now): Map<Ball, Pull> {
  const all = new Map<Ball, Pull>();
  const site = balls[0] as Ball;
  const waits = sight.phase === 'scanning' && !balls.some(({ cord }) => cord);
  for (const ball of balls) {
    if (ball === front?.ball) {
      all.set(ball, { to: [front.x, front.y], force: 26, brake: 8, firm: true, free: true });
      continue;
    }
    if (ball.self) {
      let to: [number, number] = whole ? lean : middle(area);
      if (waits) to = [to[0] + Math.cos(around) * area.w * 0.24, to[1] + Math.sin(around) * area.h * 0.2];
      if (front) to = aside(ball, ...to, front.seen);
      all.set(ball, { to, force: whole ? 12 : 5, brake: whole ? 7 : 4, free: whole || front !== null });
      continue;
    }
    if (!ball.cord) continue;
    if (!ball.files) {
      all.set(ball, { to: [site.x, site.y], force: 22, brake: 6, free: true, through: true });
      continue;
    }
    const inside = Math.hypot(ball.x - site.x, ball.y - site.y) < site.r + ball.r && ball.r < 1.8;
    let to: [number, number] = placeOf(ball.home, area);
    if (front) to = aside(ball, ...to, front.seen);
    all.set(ball, { to, force: 1.5, brake: 1.7, through: inside, free: front !== null });
  }
  return all;
}

/** Yarn does not lie on the name of the one that is looked at. */
export function stonesOf({ seen: { x, y, w, h } }: Front): { x: number; y: number; r: number }[] {
  return [-0.36, -0.12, 0.12, 0.36].map((at) => ({ x: x + at * w, y: y - h * 0.34, r: h * 0.42 }));
}
