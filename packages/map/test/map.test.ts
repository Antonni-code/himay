import { describe, expect, it } from 'vitest';
import { addEvent, type Item, type Mark, MOST_MARKS, toMarks } from '../src/index.ts';
import { layout } from '../src/layout.ts';
import { createScene } from '../src/scene.ts';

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

  it('gives every service a place inside the canvas, off the yarn and off the others', () => {
    const marks = toMarks(many(300));
    const { core, bundles } = layout({ marks, box });
    expect(bundles).toHaveLength(7);
    bundles.forEach(({ x, y, reach }, a) => {
      expect(x - reach).toBeGreaterThan(box.l);
      expect(x + reach).toBeLessThan(box.w - box.r);
      expect(y - reach).toBeGreaterThan(box.t);
      expect(y + reach).toBeLessThan(box.h - box.b);
      expect(Math.hypot((x - core.x) / core.coil.x, (y - core.y) / core.coil.y)).toBeGreaterThan(1);
      for (const other of bundles.slice(a + 1))
        expect(Math.hypot(x - other.x, y - other.y)).toBeGreaterThan((reach + other.reach) * 0.9);
    });
  });

  it('moves little when one request joins', () => {
    const old = layout({ marks: toMarks(many(80)), box });
    const next = layout({ marks: toMarks(many(81)), box, from: old });
    for (const { owner, x, y } of next.bundles) {
      const before = old.bundles.find((bundle) => bundle.owner === owner);
      expect(Math.hypot(x - (before?.x ?? 1e9), y - (before?.y ?? 1e9))).toBeLessThan(40);
    }
  });

  it('survives having nothing to place, and no room', () => {
    expect(layout({ marks: [], box }).core.r).toBeGreaterThan(0);
    const { r, bundles } = layout({
      marks: toMarks(many(20)),
      box: { w: 1, h: 1, l: 0, r: 0, t: 0, b: 0 },
    });
    expect([...r, ...bundles.flatMap(({ x, y }) => [x, y])].every(Number.isFinite)).toBe(true);
  });
});

it('pulls threads out of the ball, and comes to rest', () => {
  const scene = createScene();
  scene.reset();
  const marks: Mark[] = toMarks(many(30));
  scene.set(marks, layout({ marks, box }));
  scene.aim(100, 'done', null);
  scene.wind(0, 1 / 60, box);
  let steps = 0;
  while (scene.strands.step(1 / 60) && steps < 1000) steps++;
  expect(steps).toBeLessThan(240);
  const { x = 0, y = 0, reach = 0 } = scene.cords.of('Service 1')?.bundle ?? {};
  const [ax, ay] = scene.strands.end(scene.slotOf(1));
  expect(Math.hypot(ax - x, ay - y)).toBeLessThan(reach);
});

it('starts over for another page without drawing the one before', () => {
  const scene = createScene();
  const marks = toMarks(many(40));
  scene.set(marks, layout({ marks, box }));
  const { core } = scene.placed() ?? {};
  scene.reset();
  expect(scene.placed()).toMatchObject({ core, bundles: [] });
  scene.aim(0, 'scanning', null);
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
