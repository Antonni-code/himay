import type { Ball } from './ball.ts';
import type { Box } from './types.ts';
import { clamp, rnd } from './vec.ts';

/** The part of the table that is free, in the measure of the yarn. `tall` is a phone held upright. */
export type Area = { w: number; h: number; tall: boolean; under?: Sides };
/** How much further balls may lie on each side, where the table goes on under glass. */
export type Sides = { l: number; r: number; t: number; b: number };
export type Rect = { x: number; y: number; w: number; h: number };

/** Square pixels of the screen for each square step of the table. */
const GRAIN = 210;
/** How much of the table the balls may cover. */
const FULL = 0.3;
/** From this many balls on they may lie anywhere. */
const CROWD = 12;

/**
 * A small screen shows a smaller table, so that yarn stays yarn. A crowd gets a larger one. A table that `was` upright
 * stays so for a while: every change of that gives all balls other places.
 */
export function areaOf(box: Box, balls: Ball[], was = false): Area {
  const [w, h] = [Math.max(80, box.w - box.l - box.r), Math.max(80, box.h - box.t - box.b)];
  const tall = w / h < (was ? 1.5 : 1.05);
  const room = clamp((w * h) / GRAIN, tall ? 1450 : 1800, 3500);
  let covered = 0;
  for (const { self, goal, cord } of balls)
    if (self || cord) covered += Math.PI * ((self ? 7 : goal) + 0.8) ** 2;
  const all = Math.max(room, covered / FULL);
  const size = Math.sqrt(all / (w * h));
  const { l = 0, r = 0, t = 0, b = 0 } = box.under ?? {};
  return { w: w * size, h: h * size, tall, under: { l: l * size, r: r * size, t: t * size, b: b * size } };
}

/** Where a home is on the table: those at a side that goes on under glass lie partly under it. */
export function placeOf([x, y]: [number, number], { w, h, under }: Area): [number, number] {
  const { l = 0, r = 0, t = 0, b = 0 } = under ?? {};
  return [x * (w + 2 * (x < 0 ? l : r)), y * (h + 2 * (y < 0 ? b : t))];
}

/** The site lies in the middle. On a phone the words need the lower half. */
export const middle = ({ h, tall }: Area): [number, number] => [0, tall ? h * 0.2 : 0];

/** Kept free: the site, and the words with the number in them as long as few balls are there. */
const taken = (x: number, y: number, area: Area, crowd: boolean) => {
  const { w, h, tall } = area;
  if (Math.hypot(x * w, y * h - middle(area)[1]) < (tall ? 9.4 : 13.5)) return true;
  if (crowd) return false;
  if (tall) return y < 0 && (y > -0.27 || (Math.abs(x) < 0.3 && y > -0.36));
  return y > 0.12 && x > -0.44 && x < -0.2;
};

/** A place of its own for a ball: as far from the others as there is, and not where the site lies. */
export function homeFor(ball: Ball, others: Ball[], area: Area): [number, number] {
  const { w, h, tall } = area;
  let best: [number, number] = [0.4, 0];
  let most = Number.NEGATIVE_INFINITY;
  for (let n = 0; n < 160; n++) {
    const x = (rnd(ball.dye * 31 + 31 + n * 1.7) - 0.5) * 0.84;
    const y = (rnd(ball.dye * 17 + 17 + n * 2.9) - 0.5) * (tall ? 0.9 : 0.78);
    if (taken(x, y, area, others.length >= CROWD)) continue;
    let far = 0.45;
    for (const { home } of others) far = Math.min(far, Math.hypot(home[0] - x, ((home[1] - y) * h) / w));
    const good = far - Math.hypot(x, y) * 0.06;
    if (good <= most) continue;
    [best, most] = [[x, y], good];
  }
  return best;
}

/** What is seen of the table while one ball is looked at closely: the ball above, its name below it. */
export function closeUp(ball: Ball, at: { x: number; y: number }, { w, h }: Area): Rect {
  const near = clamp(ball.r / (0.2 * Math.min(w, h)), 0.3, 1);
  return { x: at.x, y: at.y - h * near * 0.17, w: w * near, h: h * near };
}

/** While somebody looks closely the others make room, so that nothing lies on the name. */
export function aside(ball: Ball, x: number, y: number, open: Rect): [number, number] {
  const [dx, dy] = [x - open.x, y - open.y];
  const [w, h] = [open.w * 0.47 + ball.r, open.h * 0.5 + ball.r];
  const [ax, ay] = [w - Math.abs(dx), h - Math.abs(dy)];
  if (ax <= 0 || ay <= 0) return [x, y];
  return ax < ay ? [open.x + (Math.sign(dx) || 1) * w, y] : [x, open.y + (Math.sign(dy) || 1) * h];
}
