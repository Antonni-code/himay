import { describe, expect, it } from 'vitest';
import { createBall } from '../src/ball.ts';
import { cross, dot, type Point, plus, size } from '../src/vector.ts';

const FRAME = 1 / 60;
const TURN = Math.PI * 2;
const apart = (a: Point, b: Point) => size(plus(a, b, -1));
const first = (ball: ReturnType<typeof createBall>) => ball.layers()[0]?.index ?? 0;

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

  it('is no wheel: the yarn goes round it, and it only tumbles a little to bring the next band under the end', () => {
    const ball = createBall();
    ball.turn(0, 0, null);
    let angle = 0;
    let { foot } = ball.end();
    let [most, tumbled] = [0, 0];
    let [last] = ball.layers();
    for (let n = 0; n < 900; n++) {
      angle -= 0.05;
      ball.run(0.05);
      ball.turn(angle, 0, FRAME);
      const { foot: now, on } = ball.end();
      expect(size(now)).toBeCloseTo(1, 5);
      expect(dot(now, on)).toBeCloseTo(0, 5);
      expect(Math.cos(Math.atan2(now[1], now[0]) - angle)).toBeCloseTo(1, 5);
      most = Math.max(most, apart(now, foot));
      foot = now;
      const [top] = ball.layers();
      if (top && last && top.index === last.index) tumbled = Math.max(tumbled, apart(top.pole, last.pole));
      last = top;
    }
    expect(most).toBeLessThan(0.1);
    expect(tumbled).toBeLessThan(0.03);
  });

  it('lies still soon after nobody pulls any more', () => {
    const ball = createBall();
    for (let n = 0; n < 60; n++) {
      ball.run(0.1);
      ball.turn(-0.1 * n, 0, FRAME);
    }
    let frames = 0;
    while (ball.rest(FRAME) && frames < 600) frames++;
    expect(frames).toBeLessThan(180);
  });

  it('lies in the end so that the yarn goes on in the band it comes from, whoever rolled it', () => {
    const ball = createBall();
    const { foot, on } = ball.end();
    const axis = cross(foot, on);
    const askew = () => size(cross(ball.layers()[0]?.pole ?? [0, 0, 0], axis));
    const still = () => {
      let frames = 0;
      while (ball.rest(FRAME) && frames < 600) frames++;
      return frames;
    };
    for (let n = 0; n < 300; n++) {
      ball.run((3 * TURN) / 300);
      ball.turn(0, 0, FRAME);
    }
    expect(still()).toBeLessThan(400);
    expect(askew()).toBeLessThan(0.02);
    for (let n = 0; n < 20; n++) {
      ball.roll(2, 1);
      ball.rest(FRAME);
    }
    expect(askew()).toBeGreaterThan(0.1);
    expect(still()).toBeLessThan(500);
    expect(askew()).toBeLessThan(0.02);
    // In a picture that does not move it lies like that at once.
    ball.run(TURN * 2);
    ball.turn(0, 0, null);
    expect(first(ball)).toBe(5);
    expect(askew()).toBeLessThan(1e-6);
  });
});
