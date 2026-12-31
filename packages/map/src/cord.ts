import type { Ball, Point } from './ball.ts';
import type { Hand } from './push.ts';
import { clamp, mix, type V3 } from './vec.ts';

/** Points that a loose yarn is made of. */
export const LINKS = 26;

export const point = (x: number, y: number): Point => ({ x, y, px: x, py: y });
/** All of it still in one place: it has yet to be pulled out. */
export const coiled = (x: number, y: number): Point[] => Array.from({ length: LINKS }, () => point(x, y));

/** Lies in one soft bow from a ball to another, as if it had come to rest there. */
export function laid(from: Ball, to: Ball): Point[] {
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const far = Math.hypot(dx, dy) || 1;
  return Array.from({ length: LINKS }, (_, i) => {
    const t = i / (LINKS - 1);
    const bow = Math.sin(t * Math.PI * 2 + to.dye) * 2.4 * Math.sin(t * Math.PI);
    return point(from.x + dx * t - (dy / far) * bow, from.y + dy * t + (dx / far) * bow);
  });
}

type Spot = { x: number; y: number };
type Ends = { from: Spot; to: Spot; balls: Ball[]; skip: Ball[]; stones?: (Spot & { r: number })[] };

/**
 * The yarn between two balls lies on the table: it gives way to the others, comes along when one of its own is moved, and
 * is taken up slowly when there is too much of it. `give` goes to 0 when it should come to rest. Says how far it moved.
 */
export function drift(
  ball: Ball,
  { from, to, balls, skip, stones = [] }: Ends,
  hand: Hand | null,
  dt: number,
  rounds: number,
  give = 1,
) {
  const cord = ball.cord as Point[];
  const need = Math.hypot(to.x - from.x, to.y - from.y) * 1.22 + 2;
  ball.slack = Math.max(need, mix(ball.slack || need, need, 1 - Math.exp(-dt * 0.8)));
  const rest = ball.slack / (LINKS - 1);
  for (const p of cord) {
    const [vx, vy] = [(p.x - p.px) * 0.8, (p.y - p.py) * 0.8];
    [p.px, p.py] = [p.x, p.y];
    p.x += vx;
    p.y += vy;
    if (!hand) continue;
    const near = 1 - Math.hypot(p.x - hand.x, p.y - hand.y) / 2.4;
    if (near <= 0) continue;
    p.x += hand.vx * dt * 0.5 * near;
    p.y += hand.vy * dt * 0.5 * near;
  }
  const [first, last] = [cord[0] as Point, cord[LINKS - 1] as Point];
  // Only what lies near this yarn can be in its way.
  const [xs, ys] = [cord.map(({ x }) => x), cord.map(({ y }) => y)];
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const round = [...balls.filter((other) => !skip.includes(other)), ...stones]
    .map(({ x, y, r }) => ({ x, y, r: r * 0.55 + 0.3 }))
    .filter(({ x, y, r }) => x + r > x0 - 1 && x - r < x1 + 1 && y + r > y0 - 1 && y - r < y1 + 1);
  for (let n = 0; n < rounds; n++) {
    [first.x, first.y, last.x, last.y] = [from.x, from.y, to.x, to.y];
    for (let i = 1; i < LINKS; i++) {
      const [a, b] = [cord[i - 1] as Point, cord[i] as Point];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const far = Math.sqrt(dx * dx + dy * dy) || 0.001;
      const by = ((far - rest) / far) * (far > rest ? 0.5 : 0.12);
      a.x += dx * by;
      a.y += dy * by;
      b.x -= dx * by;
      b.y -= dy * by;
    }
    for (let i = 1; i < LINKS - 1; i++) {
      const [a, p, b] = [cord[i - 1] as Point, cord[i] as Point, cord[i + 1] as Point];
      p.x += ((a.x + b.x) / 2 - p.x) * 0.12;
      p.y += ((a.y + b.y) / 2 - p.y) * 0.12;
      for (const stone of round) {
        const dx = p.x - stone.x;
        const dy = p.y - stone.y;
        const { r } = stone;
        if (dx > r || dx < -r || dy > r || dy < -r) continue;
        const far = Math.hypot(dx, dy) || 0.001;
        if (far >= r) continue;
        p.x += (dx / far) * (r - far);
        p.y += (dy / far) * (r - far);
      }
    }
  }
  let most = 0;
  for (const p of cord) {
    if (give < 1 && p !== first && p !== last) [p.x, p.y] = [mix(p.px, p.x, give), mix(p.py, p.y, give)];
    most = Math.max(most, Math.abs(p.x - p.px) + Math.abs(p.y - p.py));
  }
  return most;
}

type End = { x: number; y: number; r: number; z: number };

/** Out from under the side of one ball, over the table, and round the side of the other under that. It never shows an end. */
export function route(cord: Point[], from: End | null, to: End, side: number, layer: number): V3[] {
  const lead = (ball: End, start: number, way: 1 | -1): { at: number; points: V3[] } => {
    let out = 0;
    while (out < LINKS - 1) {
      const p = cord[start + out * way] as Point;
      if (Math.hypot(p.x - ball.x, p.y - ball.y) > ball.r * 1.7) break;
      out++;
    }
    const at = clamp(start + out * way, 0, LINKS - 1);
    const p = cord[at] as Point;
    const a = Math.atan2(p.y - ball.y, p.x - ball.x);
    const on = (t: number, far: number, z: number): V3 => {
      const angle = a + side * way * t;
      return [ball.x + Math.cos(angle) * ball.r * far, ball.y + Math.sin(angle) * ball.r * far, z];
    };
    const points = [
      on(2.1, 0.6, ball.z - ball.r * 0.6),
      on(1.6, 0.78, ball.z - ball.r * 0.55),
      on(1.1, 0.92, ball.z - ball.r * 0.5),
      on(0.62, 1.08, ball.z - ball.r * 0.62),
      on(0.24, 1.36, 0.34),
    ];
    return { at, points };
  };
  const [a, b] = [from ? lead(from, 0, 1) : { at: 0, points: [] }, lead(to, LINKS - 1, -1)];
  const middle = cord
    .slice(a.at, Math.max(a.at, b.at + 1))
    .map(({ x, y }, i): V3 => [x, y, 0.3 + 0.14 * layer + 0.01 * i]);
  const way = [...a.points, ...middle, ...b.points.reverse()];
  for (let n = 0; n < 5; n++)
    for (let i = from ? 3 : 1; i < way.length - 3; i++) {
      const [p, q, s] = [way[i - 1] as V3, way[i] as V3, way[i + 1] as V3];
      for (const x of [0, 1, 2] as const) q[x] += ((p[x] + s[x]) / 2 - q[x]) * 0.5;
    }
  return way;
}
