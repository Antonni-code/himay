import { describe, expect, it } from 'vitest';
import { addEvent, type Item, type Mark, MOST_MARKS, toMarks } from '../src/index.ts';
import { layout } from '../src/layout.ts';
import { createScene, RESTING } from '../src/scene.ts';

const item = (n: number, more: Partial<Item> = {}): Item => ({
  id: `r${n}`,
  name: `${n}.js`,
  url: `https://shop.example/${n}.js`,
  type: 'Script',
  initiator: n ? 'r0' : null,
  owner: n % 3 ? `Service ${n % 7}` : 'This site',
  self: n % 3 === 0,
  bytes: n * 100,
  start: n,
  end: n + 50,
  failed: false,
  leak: null,
  slow: false,
  ...more,
});
const many = (count: number) => Array.from({ length: count }, (_, n) => item(n));
const box = { w: 1200, h: 800, l: 372, r: 14, t: 22, b: 78 };

describe('toMarks', () => {
  it('gives every request its own mark while they fit', () => {
    expect(toMarks(many(MOST_MARKS))).toHaveLength(MOST_MARKS);
  });

  it('groups small ones past that, and loses nobody', () => {
    const items = many(3000);
    items[5] = item(5, { bytes: 0, leak: 'confirmed' });
    items[7] = item(7, { bytes: 0, slow: true });
    const marks = toMarks(items);
    expect(marks.length).toBeLessThanOrEqual(MOST_MARKS);
    expect(marks.flatMap(({ members }) => members).sort()).toEqual(items.map(({ id }) => id).sort());
    expect(marks.reduce((sum, { bytes }) => sum + bytes, 0)).toBe(
      items.reduce((sum, { bytes }) => sum + bytes, 0),
    );
    for (const id of ['r0', 'r5', 'r7']) expect(marks.find((mark) => mark.id === id)?.members).toEqual([id]);
    const ids = new Set(marks.map(({ id }) => id));
    expect(marks.every(({ parent }) => parent === null || ids.has(parent))).toBe(true);
  });
});

describe('layout', () => {
  it('always gives the same picture for the same report', () => {
    const marks = toMarks(many(200));
    expect(layout({ marks, box })).toEqual(layout({ marks, box }));
  });

  it('keeps marks inside the canvas, apart, and other owners outside the ball', () => {
    const marks = toMarks(many(300));
    const { x, y, r, core } = layout({ marks, box });
    let overlaps = 0;
    marks.forEach((mark, a) => {
      const [ax, ay, ar] = [x[a], y[a], r[a]] as [number, number, number];
      expect(ax).toBeGreaterThan(box.l - 20);
      expect(ax).toBeLessThan(box.w);
      expect(ay).toBeGreaterThan(0);
      expect(ay).toBeLessThan(box.h);
      const far = Math.hypot(ax - core.x, ay - core.y);
      if (!mark.self) expect(far).toBeGreaterThan(core.r - ar);
      for (let b = a + 1; b < marks.length; b++) {
        const gap = Math.hypot(ax - (x[b] as number), ay - (y[b] as number)) - ar - (r[b] as number);
        if (gap < -1) overlaps++;
      }
    });
    expect(overlaps).toBeLessThan(5);
  });

  it('moves little when one request joins', () => {
    const before = toMarks(many(80));
    const old = layout({ marks: before, box });
    const next = layout({ marks: toMarks(many(81)), box, from: old });
    const moved = before.map((_, at) =>
      Math.hypot(
        (next.x[at] as number) - (old.x[at] as number),
        (next.y[at] as number) - (old.y[at] as number),
      ),
    );
    expect(moved.sort((a, b) => a - b)[40]).toBeLessThan(40);
  });

  it('survives having nothing to place, and no room', () => {
    expect(layout({ marks: [], box }).core.r).toBeGreaterThan(0);
    const { x } = layout({ marks: toMarks(many(20)), box: { w: 1, h: 1, l: 0, r: 0, t: 0, b: 0 } });
    expect([...x].every(Number.isFinite)).toBe(true);
  });
});

it('pulls threads out of the ball, and comes to rest', () => {
  const scene = createScene();
  scene.reset();
  expect(scene.resting).toHaveLength(RESTING);
  const marks: Mark[] = toMarks(many(30));
  scene.set(marks, layout({ marks, box }));
  expect(scene.resting).toHaveLength(RESTING - 30);
  scene.aim(100, 'done', null, box);
  let steps = 0;
  while (scene.strands.step(1 / 60) && steps < 1000) steps++;
  expect(steps).toBeLessThan(240);
  const placed = scene.placed();
  const [x, y] = scene.strands.end(scene.slotOf(1));
  expect(Math.hypot(x - (placed?.x[1] ?? 0), y - (placed?.y[1] ?? 0))).toBeLessThan(1);
});

it('starts over for another page without drawing the one before', () => {
  const scene = createScene();
  const marks = toMarks(many(40));
  scene.set(marks, layout({ marks, box }));
  const { core } = scene.placed() ?? {};
  scene.reset();
  expect(scene.placed()).toMatchObject({ core, ids: [], bundles: [] });
  scene.aim(0, 'scanning', null, box);
});

it('follows live events, and marks personal data that leaves', () => {
  const items = new Map<string, Item>();
  const request = {
    id: 'r1',
    url: 'https://t.example/c?em={email}',
    host: 't.example',
    type: 'Image',
    initiator: 'r0',
    owner: { name: 't.example', via: 'unknown' as const },
    timing: { asked: 5, sent: null, firstByte: null, end: null },
    sent: [{ name: 'em', place: 'query' as const, kind: 'email' as const, length: 9 }],
  };
  addEvent(items, { type: 'request', request });
  expect(items.get('r1')).toMatchObject({ leak: 'confirmed', end: null, self: false });
  addEvent(items, { type: 'end', id: 'r1', at: 40, bytes: 12, status: 200, failed: false });
  expect(items.get('r1')).toMatchObject({ end: 40, bytes: 12 });
});
