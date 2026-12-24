import { expect, it } from 'vitest';
import { createCamera } from '../src/camera.ts';
import { createPace } from '../src/pace.ts';
import { createPanes, type Pane } from '../src/panes.ts';

it('straight on, the camera leaves the plane of the page as it is, and comes back to it', () => {
  const camera = createCamera();
  camera.centre(500, 300);
  expect(camera.see([620, 210, 0])).toEqual([620, 210, 1]);
  camera.drag(300, 40, 0.016);
  camera.release();
  for (let n = 0; n < 60; n++) camera.step(1 / 60);
  expect(Math.abs(camera.see([620, 210, 0])[0] - 620)).toBeGreaterThan(20);
  camera.front();
  let steps = 0;
  while (camera.step(1 / 60) && steps < 600) steps++;
  expect(steps).toBeLessThan(200);
  const [x, y] = camera.see([620, 210, 0]);
  expect(Math.hypot(x - 620, y - 210)).toBeLessThan(1);
});

it('finds the point of the ball under a finger, from any side', () => {
  const camera = createCamera();
  camera.centre(500, 300);
  camera.drag(170, 60, 0.016);
  camera.settle();
  const [x, y, z] = camera.touch(540, 280, 100) as [number, number, number];
  expect(Math.hypot(x - 500, y - 300, z)).toBeCloseTo(100, 3);
  const seen = camera.see([x, y, z]);
  // The eye is not endlessly far away, so what is nearer lies a little further out.
  expect(Math.hypot(seen[0] - 540, seen[1] - 280)).toBeLessThan(5);
  expect(camera.touch(700, 300, 100)).toBeNull();
});

it('lets glass flow out of what was pressed, stretch on its way, and settle', () => {
  const panes = createPanes();
  const pane = (more: Partial<Pane>): Pane => ({ id: 'a', x: 0, y: 0, w: 100, h: 40, round: 20, ...more });
  panes.set([pane({ from: { x: 0, y: 0, w: 100, h: 40 }, x: 400 })]);
  const half = () => panes.pack().shape[2] as number;
  let widest = half();
  let steps = 0;
  while (panes.step(1 / 60) && steps < 600) {
    widest = Math.max(widest, half());
    steps++;
  }
  expect(widest).toBeGreaterThan(65);
  expect(steps).toBeLessThan(90);
  expect(half()).toBeCloseTo(50, 0);
  expect(panes.pack().shape[0]).toBeCloseTo(450, 0);
  panes.set([]);
  for (let n = 0; n < 60; n++) panes.step(1 / 60);
  expect(panes.pack().count).toBe(0);
});

it('draws coarser on a slow computer, flat on a very slow one, and is not fooled by a browser that saves power', () => {
  const run = (gap: (density: number) => number, frames = 400) => {
    const pace = createPace(2);
    for (let n = 0; n < frames; n++) if (pace.pass(gap(pace.density())) === 'flat') return 'flat';
    return pace.density();
  };
  expect(run(() => 1 / 60)).toBe(2);
  expect(run(() => 1 / 30)).toBe(2);
  expect(run((density) => 0.012 * density ** 2)).toBe(1);
  expect(run(() => 0.09)).toBe('flat');
  expect(run(() => 0.4, 3)).toBe('flat');
});
