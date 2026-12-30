import { expect, it } from 'vitest';
import type { Ball } from '../src/ball.ts';
import { createEye } from '../src/eye.ts';
import { toMarks } from '../src/index.ts';
import { lookAt } from '../src/look.ts';
import { ballUnder, pinAt, pinsOf } from '../src/pins.ts';
import { createTable, type Sight } from '../src/table.ts';
import type { Box } from '../src/types.ts';
import { items } from './given.ts';

const box: Box = { w: 1200, h: 800, l: 400, r: 16, t: 90, b: 110 };
const sight: Sight = {
  phase: 'done',
  time: 1e6,
  lens: null,
  hot: null,
  open: null,
  faced: null,
  over: null,
  pressed: false,
};
const look = (more: Partial<Sight> = {}, straight = false) => {
  const table = createTable();
  table.set(toMarks(items(60)));
  table.step(null, { ...sight, ...more }, box, null, null);
  const all = table.balls().flatMap((ball) => pinsOf(ball, more.faced ?? null, null));
  return { table, pins: all, eye: lookAt(table, box, straight).eye };
};

it('finds the place on the table under a pixel, and the pixel over a place', () => {
  const eye = createEye({ aim: [3, -2, 0], lean: 0.4, far: 90 }, box);
  for (const [x, y] of [
    [500, 200],
    [1100, 640],
  ] as const) {
    const [sx, sy] = eye.see(eye.hit(x, y, 2));
    expect([sx, sy]).toEqual([expect.closeTo(x, 3), expect.closeTo(y, 3)]);
  }
  const [cx, cy] = eye.see([3, -2, 0]);
  expect([cx, cy]).toEqual([expect.closeTo(792, 3), expect.closeTo(390, 3)]);
});

it('finds every ball under the pointer, looked at from the side or from above', () => {
  for (const straight of [false, true]) {
    const { table, eye } = look({}, straight);
    for (const ball of table.balls()) {
      const [x, y] = eye.see([ball.x, ball.y, ball.r]);
      expect(ballUnder(table.balls(), eye, x, y)?.owner).toBe(ball.owner);
    }
    expect(ballUnder(table.balls(), eye, 405, 95)).toBeNull();
  }
});

it('sticks a pin into an open ball for each of its files, and none into the others', () => {
  expect(look().pins).toEqual([]);
  const { table, pins } = look({ open: 'Service 2' });
  const ball = table.open()?.ball as Ball;
  expect(pins.map(({ mark }) => mark.id)).toEqual(ball.marks.map(({ id }) => id));
  expect(new Set(pins.map((pin) => pin.ball))).toEqual(new Set([ball]));
});

it('turns the file that is asked for to the front, where it can be seen and pressed', () => {
  for (const { id } of toMarks(items(60)).filter(({ owner }) => owner === 'Service 2')) {
    const { pins, eye } = look({ open: 'Service 2', faced: id });
    const pin = pins.find(({ mark }) => mark.id === id);
    if (!pin) throw new Error(`no pin for ${id}`);
    const [x, y] = eye.see(pin.head);
    expect(pinAt(pins, eye, x, y, 6)?.mark.id).toBe(id);
  }
});

it('shows what a lens is about, also in balls that are not open', () => {
  const { pins } = look({ lens: 'leaks', hot: new Set(['r4', 'r9']) });
  expect(pins.map(({ mark }) => mark.id).sort()).toEqual(['r4', 'r9']);
});
