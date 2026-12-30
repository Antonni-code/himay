import { expect, it } from 'vitest';
import { createBall } from '../src/ball.ts';
import { createTouch } from '../src/touch.ts';
import { dot } from '../src/vector.ts';

const FRAME = 1 / 60;

it('feels a pointer only on the ball, and says by how much it moved there', () => {
  const touch = createTouch();
  expect(touch.move(1.4, 0)).toBeNull();
  expect(touch.move(0.5, 0)).toBeNull();
  expect(touch.move(0.4, 0.1)?.map((value) => Math.round(value * 100))).toEqual([-10, 10]);
  for (let n = 0; n < 60; n++) touch.step(FRAME, false);
  expect(touch.now().much).toBeGreaterThan(0.5);
  touch.leave();
  let frames = 0;
  while (touch.step(FRAME, false)) frames++;
  expect(touch.now().much).toBe(0);
  expect(frames).toBeLessThan(90);
});

it('sinks in under a press and closes again, and never bounces', () => {
  const touch = createTouch();
  expect(touch.press(1.2, 0)).toBe(false);
  expect(touch.press(0.2, 0.2)).toBe(true);
  let [last, frames] = [0, 0];
  while (touch.step(FRAME, false)) {
    expect(touch.now().much).toBeGreaterThanOrEqual(last);
    last = touch.now().much;
  }
  expect(last).toBeGreaterThan(1);
  touch.letGo();
  touch.leave();
  while (touch.step(FRAME, false)) {
    expect(touch.now().much).toBeLessThanOrEqual(last);
    expect(touch.now().much).toBeGreaterThanOrEqual(0);
    [last, frames] = [touch.now().much, frames + 1];
  }
  expect(touch.now().much).toBe(0);
  expect(frames).toBeLessThan(90);
});

it('does not move for people who asked for less motion', () => {
  const touch = createTouch();
  touch.press(0, 0);
  expect(touch.step(FRAME, true)).toBe(false);
});

it('lets a hand roll the ball its own way, and the ball comes to rest', () => {
  const ball = createBall();
  const front = () => ball.layers().reduce((best, band) => (band.pole[2] > best.pole[2] ? band : best));
  const { index, pole } = front();
  for (let n = 0; n < 10; n++) {
    ball.roll(2, 0);
    ball.rest(FRAME);
  }
  const now = ball.layers().find((band) => band.index === index)?.pole ?? pole;
  // What faces us moves the way the hand goes.
  expect(now[0]).toBeGreaterThan(pole[0] + 0.05);
  expect(dot(now, now)).toBeCloseTo(1, 6);
  let frames = 0;
  while (ball.rest(FRAME)) frames++;
  expect(frames).toBeLessThan(400);
});
