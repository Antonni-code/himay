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

it('keeps a pane that has far to go about as large as it is, or it would cover everything', () => {
  const panes = createPanes();
  const pane = { id: 'a', x: 40, y: 700, w: 800, h: 60, round: 30 };
  panes.set([pane]);
  panes.settle();
  panes.set([{ ...pane, x: 160, y: 20, w: 400, h: 50 }]);
  panes.set([
    { ...pane, x: 160, y: 20, w: 400, h: 50 },
    { ...pane, id: 'b', x: 20, y: 90, w: 360, h: 270, from: pane },
  ]);
  while (panes.step(1 / 60)) {
    const { shape } = panes.pack();
    expect((shape[3] as number) * 2).toBeLessThan(60 + 60);
    expect((shape[6] as number) * 2).toBeLessThan(360 + 60);
  }
  expect((panes.pack().shape[3] as number) * 2).toBeCloseTo(50, 0);
});

it('draws coarser on a slow computer, flat on a very slow one, and is not fooled by a browser that saves power', () => {
  const run = (gap: (density: number) => number, frames = 400) => {
    const pace = createPace(2);
    for (let n = 0; n < frames; n++) {
      const now = pace.pass(gap(pace.density()));
      if (now === 'flat' || now === 'stuck') return now;
    }
    return pace.density();
  };
  expect(run(() => 1 / 60)).toBe(2);
  expect(run(() => 1 / 30)).toBe(2);
  expect(run((density) => 0.012 * density ** 2)).toBe(1);
  expect(run((density) => 0.045 * density)).toBe(0.5);
  expect(run(() => 0.09)).toBe('flat');
  expect(run(() => 0.4)).toBe('stuck');
});

it('gives up soon when even the coarsest picture would take too long, but never at the first stumble', () => {
  const [hopeless, hopeful] = [createPace(1), createPace(2)];
  expect([hopeless.coarser(8), hopeless.coarser(8)]).toEqual(['changed', 'flat']);
  expect([hopeful.coarser(3), hopeful.coarser(2), hopeful.density()]).toEqual(['changed', 'changed', 1]);
});

it('says nothing about a computer by its first moments, when the browser is still busy with the page', () => {
  const pace = createPace(2);
  for (const gap of [0.4, 0.5, 0.3, 0.3]) expect(pace.pass(gap)).toBe('same');
  for (let n = 0; n < 200; n++) expect(pace.pass(1 / 60)).toBe('same');
  expect(pace.density()).toBe(2);
});
