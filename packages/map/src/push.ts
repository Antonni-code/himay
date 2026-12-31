import type { Ball } from './ball.ts';
import type { Area } from './homes.ts';
import { clamp, ease, turn } from './vec.ts';

/** Where the pointer is on the table, and how fast it goes. */
export type Hand = { x: number; y: number; vx: number; vy: number };
/** What a hand holds, and where on it. */
export type Held = { ball: Ball; dx: number; dy: number };
export type Pull = {
  to: [number, number];
  /** How strongly it is drawn there, and how much the table brakes it. */
  force: number;
  brake: number;
  /** Nothing moves it but its own way: it is looked at, or held. */
  firm?: boolean;
  /** It may leave the part of the table that is seen. */
  free?: boolean;
  /** It comes out of another ball, or goes back into it. */
  through?: boolean;
};
type Way = { hand: Hand | null; held: Held | null; area: Area };

/** Balls roll home over the table, push each other away, and are taken along by a hand. Says how far they moved. */
export function push(balls: Ball[], pulls: Map<Ball, Pull>, { hand, held, area }: Way, dt: number): number {
  let most = 0;
  for (const ball of balls) {
    const pull = pulls.get(ball);
    if (!pull) continue;
    if (held?.ball === ball && hand) {
      ball.vx = (hand.x - held.dx - ball.x) * 14;
      ball.vy = (hand.y - held.dy - ball.y) * 14;
    } else {
      ball.vx += (pull.to[0] - ball.x) * pull.force * dt;
      ball.vy += (pull.to[1] - ball.y) * pull.force * dt;
      const left = Math.exp(-dt * pull.brake);
      ball.vx *= left;
      ball.vy *= left;
    }
    if (hand && !held && !pull.firm) sweep(ball, hand, dt);
    const [x, y] = [ball.x, ball.y];
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    if (!pull.free) fence(ball, area);
    const [dx, dy] = [ball.x - x, ball.y - y];
    const far = Math.hypot(dx, dy);
    ball.axes = turn(ball.axes, [-dy, dx, 0], far / ball.r);
    most = Math.max(most, far);
  }
  for (let n = 0; n < 3; n++)
    for (const [i, a] of balls.entries()) {
      const [one, first] = [pulls.get(a), held?.ball === a];
      if (!one) continue;
      for (let j = i + 1; j < balls.length; j++) {
        const b = balls[j] as Ball;
        const other = pulls.get(b);
        if (!other || one.through || other.through) continue;
        part(a, b, one.firm || first, other.firm || held?.ball === b, Math.min(1, dt * 40));
      }
    }
  return most;
}

/** A ball stays under a hand that reaches for it, and turns there. One that swipes past takes it along a little. */
function sweep(ball: Ball, hand: Hand, dt: number) {
  const far = Math.hypot(ball.x - hand.x, ball.y - hand.y) / (ball.r + 1.2);
  if (far >= 1) return;
  const speed = Math.hypot(hand.vx, hand.vy);
  const much = clamp((speed - 70) / 90) * (1 - far * 0.6);
  const left = Math.exp(-dt * 9 * (1 - clamp(speed / 70)));
  ball.vx = (ball.vx + hand.vx * much * dt * 6) * left;
  ball.vy = (ball.vy + hand.vy * much * dt * 6) * left;
  if (speed > 0.5)
    ball.axes = turn(ball.axes, [-hand.vy, hand.vx, 0], ((speed * dt) / ball.r) * 0.6 * (1 - far));
}

function fence(ball: Ball, { w, h, under }: Area) {
  const { l = 0, r = 0, t = 0, b = 0 } = under ?? {};
  const [wide, high] = [w / 2 - ball.r * 1.05, h / 2 - ball.r * 1.05];
  const [x, y] = [clamp(ball.x, -wide - l, wide + r), clamp(ball.y, -high - b, high + t)];
  if (x !== ball.x) [ball.x, ball.vx] = [x, ball.vx * -0.35];
  if (y !== ball.y) [ball.y, ball.vy] = [y, ball.vy * -0.35];
}

/** Two balls on a table touch each other above it, so they come closer than their sizes say. */
function part(a: Ball, b: Ball, firmA: boolean | undefined, firmB: boolean | undefined, much: number) {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const far = Math.hypot(dx, dy) || 0.01;
  const least = 2 * Math.sqrt(a.r * b.r) + 0.25;
  if (far >= least) return;
  const [ma, mb] = [a.r ** 3 * (firmA ? 99 : 1), b.r ** 3 * (firmB ? 99 : 1)];
  const by = ((least - far) / far) * much;
  const [ka, kb] = [(mb / (ma + mb)) * by, (ma / (ma + mb)) * by];
  a.x -= dx * ka;
  a.y -= dy * ka;
  b.x += dx * kb;
  b.y += dy * kb;
  const speed = ((b.vx - a.vx) * dx + (b.vy - a.vy) * dy) / far;
  if (speed >= 0) return;
  // Wool swallows most of a knock.
  const knock = (-1.25 * speed) / (1 / ma + 1 / mb);
  a.vx -= (knock / ma) * (dx / far);
  a.vy -= (knock / ma) * (dy / far);
  b.vx += (knock / mb) * (dx / far);
  b.vy += (knock / mb) * (dy / far);
}

/** A hand on the table: it knows how fast it is, also when the computer is slow. */
export function follow(old: Hand | null, x: number, y: number, dt: number): Hand {
  if (!old) return { x, y, vx: 0, vy: 0 };
  const much = ease(18, dt);
  return {
    x,
    y,
    vx: old.vx + ((x - old.x) / dt - old.vx) * much,
    vy: old.vy + ((y - old.y) / dt - old.vy) * much,
  };
}
