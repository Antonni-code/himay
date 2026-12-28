import { describe, expect, it } from 'vitest';
import { createBall } from '../src/ball.ts';
import { createReel, type Way } from '../src/reel.ts';
import { createStrands, K } from '../src/strands.ts';

const core = { x: 600, y: 400, r: 200 };
const FRAME = 1 / 60;
/** Threads to every side, from windings that lie every way. */
const ways: Way[] = [0, 1, 2, 3, 4, 5].map((n) => {
  const [x, y] = [Math.cos(n), Math.sin(n)];
  return {
    from: [600 + x * 194, 400 + y * 194, 0],
    bend: [600 + x * 330, 400 + y * 330, 100],
    to: [600 + x * 420, 400 + y * 420, 60],
  };
});

/** Every point of one strand, frame by frame, from the ball to where it goes. `before` have left it already. */
function film(before: number, way: Way | null, begin?: Way) {
  const strands = createStrands();
  const slot = strands.add();
  const ball = createBall();
  for (let n = 0; n < before; n++) ball.take();
  const reel = createReel(strands, ball);
  reel.turn(core);
  if (begin) reel.move(slot, begin, FRAME);
  if (begin) while (reel.move(slot, begin, FRAME));
  const read = () =>
    Array.from({ length: K }, (_, k) =>
      [0, 1, 2].map((axis) => strands.points()[(slot * K + k) * 4 + axis] as number),
    );
  const frames: number[][][] = begin ? [read()] : [];
  for (let n = 1, more = true; more && n < 300; n++) {
    more = reel.move(slot, way, FRAME);
    strands.step(FRAME);
    frames.push(read());
  }
  return frames;
}
const far = ([x = 0, y = 0, z = 0]: number[]) => Math.hypot(x - core.x, y - core.y, z);
const apart = (a: number[], b: number[]) => Math.hypot(...a.map((v, axis) => v - (b[axis] as number)));

describe('a thread that comes off the ball', () => {
  it('never goes through the wool, and gets to its place', () => {
    for (const slot of [0, 7, 31, 58, 89])
      for (const way of ways) {
        const frames = film(slot, way);
        for (const points of frames) for (const point of points) expect(far(point)).toBeGreaterThan(186);
        const end = frames.at(-1)?.at(-1) as number[];
        expect(apart(end, 'to' in way ? [...way.to] : [])).toBeLessThan(2);
      }
  });

  it('leaves the rest of its winding lying still', () => {
    const [first, ...rest] = film(12, ways[1] as Way);
    // Only the place where it leaves the ball moves on. What is wound stays on the circle it was wound on.
    const [a, b, c] = [0, 6, 12].map((k) => first?.[k] as number[]) as [number[], number[], number[]];
    const less = (p: number[], q: number[]) =>
      p.map((v, axis) => v - (q[axis] as number)) as [number, number, number];
    const [u, v] = [less(b, a), less(c, a)];
    const pole = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const long = Math.hypot(...pole);
    const off = (p: number[]) =>
      Math.abs(less(p, a).reduce((sum, value, axis) => sum + value * (pole[axis] as number), 0)) / long;
    const early = rest[Math.round(rest.length * 0.3)] as number[][];
    for (const point of early.slice(0, 8)) expect(off(point)).toBeLessThan(6);
  });

  it('moves without a jump, off the ball and back onto it', () => {
    for (const frames of [film(12, ways[2] as Way), film(12, null, ways[2] as Way)]) {
      let most = 0;
      frames.forEach((points, n) => {
        // The first picture after the cut counts the points from the new end. Nothing is seen to move.
        if (n > 1)
          points.forEach((point, k) => {
            most = Math.max(most, apart(point, frames[n - 1]?.[k] as number[]));
          });
      });
      expect(most).toBeLessThan(60);
    }
  });

  it('has its place on the ball at once when it belongs to the site itself', () => {
    const frames = film(3, { name: 'r3', x: 660, y: 340 });
    for (const points of frames)
      for (const point of points) expect(Math.abs(far(point) - core.r)).toBeLessThan(12);
    const [x = 0, y = 0] = frames[0]?.at(-1) ?? [];
    expect(Math.hypot(x - 660, y - 340)).toBeLessThan(3);
  });
});
