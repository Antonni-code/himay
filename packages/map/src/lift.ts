import type { Ball } from './ball.ts';
import { face, stick } from './pins.ts';
import type { Sight } from './table.ts';
import { touch } from './touch.ts';
import { ease, mix } from './vec.ts';

type Now = { sight: Sight; open: Ball | null; main: Ball | undefined; held: Ball | null; turns: boolean };

/** Balls rise to the hand, step back while something else is looked at, and show their pins. Says if one still does. */
export function lift(balls: Ball[], { sight, open, main, held, turns }: Now, dt: number | null): boolean {
  let moves = false;
  const others = balls.some(({ self, marks }) => !self && marks.length);
  for (const ball of balls) {
    const hot = sight.hot && ball.marks.some(({ id }) => sight.hot?.has(id));
    const under = sight.over === ball.owner;
    let up = ball === main ? 0 : under ? 1 : hot ? 0.7 : 0;
    if (sight.pressed && under) up = -0.35;
    if (held === ball) up = 1.6;
    const dim = open ? (open === ball ? 0 : 0.35) : sight.hot && !hot ? 1 : 0;
    // With nobody else in there, all of its yarn turns out to be its own.
    const plain = ball.self && sight.phase !== 'scanning' && ball.files > 0 && !others ? 1 : 0;
    for (const [key, goal, rate] of [
      ['up', up, 11],
      ['dim', dim, 6],
      ['plain', plain, 2.2],
    ] as const) {
      ball[key] = dt === null ? goal : mix(ball[key], goal, ease(rate, dt));
      if (Math.abs(ball[key] - goal) > 0.003) moves = true;
      else ball[key] = goal;
    }
    const tip = under && held !== ball ? (sight.tip ?? null) : null;
    if (touch(ball, tip, sight.pressed, dt)) moves = true;
    if (stick(ball, sight, open === ball, dt)) moves = true;
    if (turns && face(ball, sight, open === ball, dt)) moves = true;
  }
  return moves;
}
