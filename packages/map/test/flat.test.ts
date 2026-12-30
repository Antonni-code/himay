import { expect, it } from 'vitest';
import { createBall } from '../src/ball.ts';
import { drawBall } from '../src/flat/ball.ts';
import type { Rgb } from '../src/types.ts';
import { readyFor } from '../src/wind.ts';

const SIDE = 120;
const dyes = Array.from({ length: 12 }, (_, n): Rgb => (n === 3 ? [0, 0.8, 0] : [0, 0, 0.8]));
const paint = (r: number, self: boolean, leaking = 0, plain = 0) => {
  const picture = { width: SIDE, height: SIDE, data: new Uint8ClampedArray(SIDE * SIDE * 4) } as ImageData;
  const ball = { ...createBall('Service 1', self), r, plain };
  drawBall(picture, ball, SIDE / 2 / r / 1.04, { own: [0.8, 0.8, 0.8], dyes, red: [0.8, 0, 0], leaking });
  const at = (x: number, y: number) => [...picture.data.subarray((y * SIDE + x) * 4, (y * SIDE + x) * 4 + 4)];
  /** The share of the ball that is mostly red, green or blue. */
  const share = (part: 0 | 1 | 2) => {
    let [all, much] = [0, 0];
    for (let n = 0; n < picture.data.length; n += 4) {
      if (picture.data[n + 3] !== 255) continue;
      all++;
      const rgb = picture.data.subarray(n, n + 3);
      if ([0, 1, 2].every((k) => k === part || (rgb[part] as number) > (rgb[k] as number) + 30)) much++;
    }
    return much / all;
  };
  return { data: picture.data, at, share };
};

it('covers the whole ball with yarn, and nothing beside it', () => {
  const { at } = paint(5, false);
  for (const [x, y] of [
    [0, 0],
    [119, 0],
    [2, 100],
  ] as const)
    expect(at(x, y)).toEqual([0, 0, 0, 0]);
  for (let n = 10; n < 110; n += 7) expect(at(n, 60)[3]).toBe(255);
  // Lit from the upper left.
  const light = (x: number, y: number) => {
    let sum = 0;
    for (let k = 0; k < 144; k++) sum += at(x + (k % 12), y + Math.floor(k / 12))[1] as number;
    return sum;
  };
  expect(light(30, 30)).toBeGreaterThan(light(80, 80) * 1.3);
});

it('shows the dyes on the site before it is taken apart, and the one that comes next on top', () => {
  expect(paint(10, true).share(2)).toBeGreaterThan(0.4);
  expect(paint(readyFor(3, 9.9), true).share(1)).toBeGreaterThan(paint(readyFor(4, 9.9), true).share(1));
});

it('is all of one colour once it turns out that nobody else is in there', () => {
  const { share, at } = paint(10, true, 0, 1);
  expect(share(1) + share(2)).toBe(0);
  expect(at(50, 50)[3]).toBe(255);
  // Its own leak is not hidden by yarn that was meant for others.
  expect(paint(10, true, 1, 1).share(0)).toBeGreaterThan(0.05);
});

it('has red yarn only where something leaks, and little of it as long as that is only possible', () => {
  const [none, maybe, sure] = [0, 0.5, 1].map((leaking) => paint(5, false, leaking).share(0));
  expect(none).toBe(0);
  expect(maybe).toBeGreaterThan(0);
  expect(sure).toBeGreaterThan((maybe as number) * 2);
});

it('draws the same ball the same way', () => {
  expect(paint(6, true).data).toEqual(paint(6, true).data);
});
