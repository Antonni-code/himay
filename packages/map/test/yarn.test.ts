import { describe, expect, it } from 'vitest';
import { type Coil, lies, ruler, string, TURN } from '../src/coil.ts';
import type { Mark } from '../src/index.ts';
import { layout } from '../src/layout.ts';
import { createScene } from '../src/scene.ts';
import { K } from '../src/strands.ts';

const box = { w: 1200, h: 800, l: 372, r: 14, t: 22, b: 78 };
const coil: Coil = { x: 260, y: 200, inner: 0.4, turns: 3.4 };
const FRAME = 1 / 60;

/** `own` requests of the site itself and then `others`, one every 40 ms. */
const page = (own: number, others: number): Mark[] =>
  Array.from({ length: own + others }, (_, n) => ({
    id: `r${n}`,
    owner: n < own ? 'This site' : `Service ${n % 4}`,
    self: n < own,
    bytes: (n % 7) * 30000,
    start: n * 40,
    end: n * 40 + 90,
    leak: null,
    members: [`r${n}`],
    parent: n ? 'r0' : null,
  }));

function open(marks: Mark[]) {
  const scene = createScene();
  scene.reset();
  scene.set([], layout({ marks: [], box }));
  scene.aim(0, 'empty', 'slow', null);
  scene.wind(0, FRAME, box);
  scene.set(marks, layout({ marks, box }));
  return scene;
}
const until = (scene: ReturnType<typeof open>, time: number, seconds: number, each = () => {}) => {
  for (let n = 0; n < seconds * 60; n++) {
    scene.aim(time, 'done', null, FRAME);
    scene.wind(0, FRAME, box);
    scene.strands.step(FRAME);
    each();
  }
};

describe('the coil', () => {
  it('turns lengths of yarn into angles and back', () => {
    const rule = ruler(coil);
    for (const share of [0, 0.1, 0.5, 0.93, 1])
      expect(rule.of(rule.at(rule.whole * share))).toBeCloseTo(rule.whole * share, 3);
  });

  it('never lies on itself', () => {
    const far = (c: number) => Math.hypot(...lies(coil, c));
    for (let c = 0; c < (coil.turns - 1) * TURN; c += 0.05)
      expect(far(c) - far(c + TURN)).toBeGreaterThan(14);
  });

  it('strings drops in their order, apart from each other, however many there are', () => {
    for (const count of [1, 2, 40, 300]) {
      const sizes = Array.from({ length: count }, (_, n) => 10 + (n % 5) * 3);
      const { fit, along } = string(
        sizes.map((_, n) => `r${n}`),
        sizes,
        4000,
      );
      along.forEach((at, n) => {
        expect(at).toBeGreaterThanOrEqual(0);
        expect(at).toBeLessThanOrEqual(1);
        if (!n) return;
        const gap = (at - (along[n - 1] as number)) * 4000;
        expect(gap).toBeGreaterThan(((sizes[n] as number) + (sizes[n - 1] as number)) * fit);
      });
    }
  });
});

describe('the one long yarn', () => {
  it('takes the ball apart: the more of it lies on the table, the smaller the ball', () => {
    const scene = open(page(30, 10));
    const start = scene.core().r;
    let [size, whole, most] = [start, scene.rope.whole(), 0];
    until(scene, 5000, 8, () => {
      const now = scene.core().r;
      expect(now).toBeLessThanOrEqual(size + 1e-6);
      most = Math.max(most, scene.rope.whole() - whole);
      [size, whole] = [now, scene.rope.whole()];
    });
    expect(size).toBeLessThan(start * 0.3);
    expect(whole).toBeGreaterThan(start * 9);
    // It is laid, not thrown: nowhere near a whole turn in one picture.
    expect(most).toBeLessThan(90);
  });

  it('has no gaps between its parts, and never goes through the ball', () => {
    const scene = open(page(30, 10));
    until(scene, 5000, 5, () => {
      const points = scene.strands.points();
      const { x, y, r } = scene.core();
      const { slots } = scene.rope;
      for (const [part, slot] of slots.entries()) {
        const [a, b] = [slot * K * 4, (slot * K + K - 1) * 4];
        const next = slots[part + 1];
        if (next !== undefined)
          for (let n = 0; n < 3; n++)
            expect(Math.abs((points[b + n] as number) - (points[next * K * 4 + n] as number))).toBeLessThan(
              0.01,
            );
        // Its last part ends in the wool.
        if (part > slots.length - 3) continue;
        const far = Math.hypot(
          (points[a] as number) - x,
          (points[a + 1] as number) - y,
          points[a + 2] as number,
        );
        expect(far).toBeGreaterThan(r * 0.99);
      }
    });
  });

  it('carries every file of the site to its place, in the order they were asked for', () => {
    const marks = page(24, 6);
    const scene = open(marks);
    until(scene, 5000, 9);
    const placed = scene.placed();
    marks.forEach((_, at) => {
      const [x, y] = scene.strands.end(scene.slotOf(at));
      expect(Math.hypot(x - (placed?.x[at] ?? 0), y - (placed?.y[at] ?? 0))).toBeLessThan(at < 24 ? 14 : 1.5);
      if (at && at < 24) expect(placed?.along[at]).toBeGreaterThan((placed?.along[at - 1] as number) ?? 0);
    });
  });

  it('lets threads to others begin on the yarn itself', () => {
    const scene = open(page(12, 12));
    until(scene, 5000, 9);
    const points = scene.strands.points();
    for (let at = 12; at < 24; at++) {
      const j = scene.slotOf(at) * K * 4;
      let least = 1e9;
      for (const slot of scene.rope.slots)
        for (let k = 0; k < K; k++) {
          const i = (slot * K + k) * 4;
          least = Math.min(
            least,
            Math.hypot(
              (points[i] as number) - (points[j] as number),
              (points[i + 1] as number) - (points[j + 1] as number),
            ),
          );
        }
      expect(least).toBeLessThan(12);
    }
  });

  it('is wound up again when somebody goes back in time', () => {
    const scene = open(page(20, 10));
    until(scene, 5000, 8);
    const { r } = scene.core();
    until(scene, 100, 5);
    expect(scene.core().r).toBeGreaterThan(r * 2);
    expect(scene.off(scene.slotOf(2))).toBe(1);
    for (const at of [3, 19, 20, 29]) expect(scene.off(scene.slotOf(at))).toBe(0);
    let steps = 0;
    while (scene.aim(100, 'done', null, FRAME) && steps < 600) steps++;
    expect(steps).toBeLessThan(200);
  });
});
