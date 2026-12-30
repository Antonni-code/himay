import { describe, expect, it } from 'vitest';
import { createBall, type Leaves, REST } from '../src/ball.ts';
import { cross, dot, long, type Point, plus, size } from '../src/vector.ts';

const FRAME = 1 / 60;
const TURN = Math.PI * 2;
const apart = (a: Point, b: Point) => size(plus(a, b, -1));
const first = (ball: ReturnType<typeof createBall>) => ball.layers()[0]?.index ?? 0;

/** How the yarn leaves a ball that rolls in this direction. */
const leaving = (angle: number): Leaves => {
  const on: Point = [Math.cos(angle), Math.sin(angle), 0];
  const foot = long([-on[1] * 0.6, on[0] * 0.6, -0.8], 1);
  return { foot, on, pole: cross(foot, on) };
};
const rests = (ball: ReturnType<typeof createBall>) => {
  let frames = 0;
  while (ball.rest(FRAME) && frames < 600) frames++;
  return frames;
};

describe('the ball of yarn', () => {
  it('really loses a band every time the yarn has gone round it, and shows the one under it', () => {
    const ball = createBall();
    for (let turn = 1; turn <= 12; turn++) {
      const under = ball.layers()[1]?.index;
      let gone = 0;
      for (let n = 0; n < 60; n++) {
        ball.run(TURN / 60 + 1e-9);
        const now = Math.abs(ball.front().part);
        if (n < 59) expect(now).toBeGreaterThan(gone);
        gone = now;
      }
      expect(first(ball)).toBe(turn);
      expect(first(ball)).toBe(under);
    }
  });

  it('is wound up again by the same way', () => {
    const ball = createBall();
    for (let n = 0; n < 900; n++) ball.run(0.1);
    expect(first(ball)).toBe(14);
    for (let n = 0; n < 900; n++) ball.run(-0.1);
    expect(Math.abs(first(ball) + Math.abs(ball.front().part))).toBeCloseTo(0, 5);
  });

  it('turns under its own yarn without a jump, and that goes on in the winding that lies there', () => {
    const ball = createBall();
    ball.turn(leaving(0), 0, null);
    let [last] = ball.layers();
    let most = 0;
    for (let n = 1; n < 900; n++) {
      // It rolls on in a circle, and the yarn leaves it on the side it comes from.
      ball.run(0.05);
      ball.turn(leaving(n * 0.02), -0.05, FRAME);
      const { foot, on, pole } = ball.end();
      const ring = ball.ring();
      expect(size(foot)).toBeCloseTo(1, 5);
      expect(dot(foot, on)).toBeCloseTo(0, 5);
      expect(apart(ring.u, foot)).toBeCloseTo(0, 5);
      expect(apart(ring.pole, pole)).toBeCloseTo(0, 5);
      const [top] = ball.layers();
      if (top && last && top.index === last.index) most = Math.max(most, apart(top.pole, last.pole));
      last = top;
    }
    expect(most).toBeGreaterThan(0.01);
    expect(most).toBeLessThan(0.12);
  });

  it('lies still soon after nobody pushes it any more', () => {
    const ball = createBall();
    for (let n = 0; n < 60; n++) {
      ball.run(0.1);
      ball.turn(leaving(n * 0.03), -0.1, FRAME);
    }
    expect(rests(ball)).toBeLessThan(180);
  });

  it('comes back to where its yarn runs off straight, whoever rolled it', () => {
    const ball = createBall();
    const askew = () => size(cross(ball.layers()[0]?.pole ?? [0, 0, 0], ball.end().pole));
    for (let n = 0; n < 300; n++) {
      ball.run((3 * TURN) / 300);
      ball.turn(REST, 0, FRAME);
    }
    expect(rests(ball)).toBeLessThan(400);
    expect(askew()).toBeLessThan(0.02);
    for (let n = 0; n < 20; n++) {
      ball.roll(2, 1);
      ball.rest(FRAME);
    }
    expect(askew()).toBeGreaterThan(0.1);
    expect(rests(ball)).toBeLessThan(500);
    expect(askew()).toBeLessThan(0.02);
    // In a picture that does not move it lies like that at once.
    ball.run(TURN * 2);
    ball.turn(leaving(1), 0, null);
    expect(first(ball)).toBe(5);
    expect(askew()).toBeLessThan(1e-6);
  });
});
