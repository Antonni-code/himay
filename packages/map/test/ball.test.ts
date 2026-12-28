import { describe, expect, it } from 'vitest';
import { createBall } from '../src/ball.ts';
import { dot, type Point, plus, size } from '../src/vector.ts';

const FRAME = 1 / 60;
const LEFT: Point = [-1, 0.2, 0.1];
const apart = (a: Point, b: Point) => size(plus(a, b, -1));

function start() {
  const ball = createBall();
  ball.roll(0, LEFT, null);
  return ball;
}
/** Windings left on the outermost bands, and which band is the first. */
const left = (ball: ReturnType<typeof createBall>) => {
  const [top] = ball.layers();
  return { first: top?.index ?? 0, windings: (top?.threads ?? 0) - (top?.low ?? 0) - (top?.high ?? 0) };
};

describe('the ball of yarn', () => {
  it('really loses every winding that runs off it, and shows the band under it', () => {
    const ball = start();
    const lost: number[] = [];
    let before = left(ball);
    for (let turn = 0; turn < 30; turn++) {
      const under = ball.layers()[1];
      for (let n = 0; n < 60; n++) ball.run((Math.PI * 2) / 60 + 1e-9);
      const now = left(ball);
      lost.push(now.first === before.first ? before.windings - now.windings : before.windings);
      if (now.first !== before.first) expect(ball.layers()[0]?.index).toBe(under?.index);
      before = now;
    }
    expect(lost).toEqual(lost.map(() => 1));
    expect(before.first).toBeGreaterThan(3);
  });

  it('gives a winding of its own to every thread, and takes them all back', () => {
    const ball = start();
    const whole = left(ball);
    const rings = Array.from({ length: 300 }, () => ball.take());
    expect(new Set(rings.map(({ pole, off }) => `${pole} ${off}`)).size).toBe(300);
    expect(left(ball).first).toBeGreaterThan(30);
    for (let n = 0; n < 300; n++) ball.give();
    expect(left(ball)).toEqual(whole);
  });

  it('is wound up again by the same way', () => {
    const ball = start();
    const whole = left(ball);
    for (let n = 0; n < 900; n++) ball.run(0.1);
    expect(left(ball).first).toBeGreaterThan(whole.first);
    for (let n = 0; n < 899; n++) ball.run(-0.1);
    expect(left(ball).first).toBeCloseTo(whole.first, 0);
  });

  it('rolls so that the end leaves it low in front, towards who pulls, and never jumps', () => {
    const ball = start();
    let { foot } = ball.end();
    let [most, seen, toward] = [0, 0, 0];
    for (let n = 0; n < 1200; n++) {
      ball.run(0.12);
      ball.roll(0.12, LEFT, FRAME);
      const now = ball.end();
      most = Math.max(most, apart(now.foot, foot));
      if (now.foot[1] > 0.2 && now.foot[2] > 0) seen++;
      if (dot(now.away, LEFT) > 0.6) toward++;
      expect(size(now.foot)).toBeCloseTo(1, 5);
      foot = now.foot;
    }
    expect(most).toBeLessThan(0.2);
    expect(seen).toBeGreaterThan(1100);
    expect(toward).toBeGreaterThan(1100);
  });

  it('lies still when nobody pulls', () => {
    const ball = start();
    for (let n = 0; n < 60; n++) {
      ball.run(0.1);
      ball.roll(0.1, LEFT, FRAME);
    }
    for (let n = 0; n < 120; n++) ball.roll(0, LEFT, FRAME);
    expect(ball.still()).toBe(true);
  });
});
