import { afterEach, expect, it, vi } from 'vitest';
import { createBall } from '../src/ball.ts';
import { drawBall } from '../src/flat/ball.ts';
import { weave, wound } from '../src/flat/weave.ts';

const SIDE = 82;
const R = 40;
const none = { x: 0, y: 0, much: 0 };
const paint = (ball = createBall(), touch = none, accent: [number, number, number] = [0, 0, 1]) => {
  const data = new Uint8ClampedArray(SIDE * SIDE * 4);
  weave(data, SIDE, R, { ball: wound(ball), yarn: [0.8, 0.8, 0.8], accent, dark: true, touch });
  return data;
};

it('winds a closed ball, with nothing beside it', () => {
  const data = paint();
  for (let y = 0; y < SIDE; y++)
    for (let x = 0; x < SIDE; x++) {
      const far = Math.hypot(x + 0.5 - SIDE / 2, y + 0.5 - SIDE / 2);
      const alpha = data[(y * SIDE + x) * 4 + 3] as number;
      if (far < R - 1.5) expect(alpha).toBe(255);
      if (far > R) expect(alpha).toBe(0);
    }
});

it('has light on one side, shade on the other, and some windings in the accent colour', () => {
  const data = paint();
  const sum = (from: number, to: number) => {
    let all = 0;
    for (let y = from; y < to; y++)
      for (let x = from; x < to; x++) all += data[(y * SIDE + x) * 4 + 2] as number;
    return all;
  };
  expect(sum(16, 36)).toBeGreaterThan(sum(46, 66) * 1.2);
  let blue = 0;
  for (let at = 0; at < data.length; at += 4)
    if ((data[at + 2] as number) > (data[at] as number) * 2 + 20) blue++;
  expect(blue).toBeGreaterThan(50);
  expect(blue).toBeLessThan(SIDE * SIDE * 0.4);
});

it('gives way under a finger, and changes when yarn comes off', () => {
  const plain = paint();
  expect(paint(createBall(), { x: 0.1, y: 0, much: 1 })).not.toEqual(plain);
  const ball = createBall();
  ball.run(2);
  expect(paint(ball)).not.toEqual(plain);
});

afterEach(() => vi.unstubAllGlobals());

it('is as fine as the screen once it lies still, however slow its first picture was', () => {
  const canvas = { width: 0, height: 0, getContext: () => ({ putImageData: () => {} }) };
  vi.stubGlobal('document', { createElement: () => canvas });
  vi.stubGlobal(
    'ImageData',
    class {
      data: Uint8ClampedArray;
      constructor(w: number, h: number) {
        this.data = new Uint8ClampedArray(w * h * 4);
      }
    },
  );
  // A clock that runs a hundred times too fast for the first picture, and as fast as a quick computer for the others.
  let [now, asked] = [0, 0];
  vi.stubGlobal('performance', {
    now: () => (now += asked++ % 2 ? (asked < 3 ? 60 : canvas.width ** 2 / 2e4) : 0),
  });
  const nothing = () => {};
  const g = {
    createRadialGradient: () => ({ addColorStop: nothing }),
    fillRect: nothing,
    drawImage: nothing,
    getTransform: () => ({ a: 2 }),
  } as unknown as CanvasRenderingContext2D;
  const scene = {
    ball: createBall(),
    core: () => ({ x: 0, y: 0, r: 150 }),
    touch: { now: () => ({ ...none, swell: 1 }) },
  };
  const wool: [number, number, number] = [0.8, 0.7, 0.6];
  const tones = { paper: wool, pane: wool, accent: wool, leak: wool, yarn: wool, dark: false };
  const draw = () => drawBall(g, scene as never, tones, { rest: 1, quiet: 0, patience: 6, crew: null });
  draw();
  expect(canvas.width).toBeLessThan(400);
  let pictures = 0;
  while (draw() && pictures < 100) pictures++;
  expect(canvas.width).toBe(602);
  expect(pictures).toBeLessThan(20);
});
