import { describe, expect, it } from 'vitest';
import { type Coil, lies, string, TURN } from '../src/coil.ts';
import type { Mark, Placed } from '../src/index.ts';
import { layout } from '../src/layout.ts';
import { createScene } from '../src/scene.ts';
import { K } from '../src/strands.ts';

const box = { w: 1200, h: 800, l: 372, r: 14, t: 22, b: 78 };
const coil: Coil = { x: 260, y: 200, inner: 0.4, turns: 2.4, open: 2.4 };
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
  it('is laid by a hand, but never on itself', () => {
    const far = (w: number) => Math.hypot(...lies(coil, w));
    let [least, most] = [1e9, 0];
    for (let w = 0; w < (coil.turns - 1) * TURN; w += 0.05) {
      const gap = far(w + TURN) - far(w);
      [least, most] = [Math.min(least, gap), Math.max(most, gap)];
    }
    expect(least).toBeGreaterThan(14);
    expect(most).toBeGreaterThan(least * 1.5);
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
  it('is left behind by the ball: the more of it lies on the table, the smaller the ball', () => {
    const scene = open(page(30, 10));
    const start = scene.core().r;
    let [size, fed, most] = [start, 0, 0];
    until(scene, 5000, 8, () => {
      const now = scene.core().r;
      expect(now).toBeLessThanOrEqual(size + 1e-6);
      if (fed) most = Math.max(most, scene.rope.fed() - fed);
      [size, fed] = [now, scene.rope.fed()];
    });
    expect(size).toBeLessThan(start * 0.3);
    expect(fed).toBeGreaterThan(start * 6);
    // The ball rolls, nobody throws it.
    expect(most).toBeLessThan(90);
  });

  it('lies still where it lies, while the ball rolls on', () => {
    const scene = open(page(30, 10));
    // Once its end has come down.
    until(scene, 5000, 1.2);
    const places = [0, 100, 200, 300];
    const before = places.map((m) => scene.rope.at(m));
    const from = scene.core();
    until(scene, 5000, 0.3);
    const to = scene.core();
    expect(Math.hypot(to.x - from.x, to.y - from.y)).toBeGreaterThan(40);
    for (const [n, m] of places.entries()) {
      const [x, y] = scene.rope.at(m);
      expect(Math.hypot(x - (before[n]?.[0] ?? 0), y - (before[n]?.[1] ?? 0))).toBeLessThan(5);
    }
  });

  it('has no gaps between its parts, and never goes through the ball', () => {
    const scene = open(page(30, 10));
    until(scene, 5000, 5, () => {
      const points = scene.strands.points();
      const { x, y, z, r } = scene.core();
      const { slots } = scene.rope;
      for (const [part, slot] of slots.entries()) {
        const [a, b] = [slot * K * 4, (slot * K + K - 1) * 4];
        const next = slots[part + 1];
        if (next !== undefined)
          for (let n = 0; n < 3; n++)
            expect(Math.abs((points[b + n] as number) - (points[next * K * 4 + n] as number))).toBeLessThan(
              0.01,
            );
        // Its last parts end in the wool.
        if (part > slots.length - 5) continue;
        const far = Math.hypot(
          (points[a] as number) - x,
          (points[a + 1] as number) - y,
          (points[a + 2] as number) - z,
        );
        expect(far).toBeGreaterThan(r * 0.99);
      }
    });
  });

  it('carries the files of the site out of the ball, in the order they were asked for', () => {
    const marks = page(24, 6);
    const scene = open(marks);
    const place = (at: number) => scene.strands.end(scene.slotOf(at));
    const { x, y } = scene.core();
    until(scene, 5000, 9);
    const [fx, fy] = scene.rope.at(0);
    // The page itself closes the free end, which lies furthest out.
    expect(Math.hypot(place(0)[0] - fx, place(0)[1] - fy)).toBeLessThan(14);
    expect(Math.hypot(place(0)[0] - x, place(0)[1] - y)).toBeGreaterThan(
      Math.hypot(place(23)[0] - x, place(23)[1] - y) * 1.5,
    );
    const { along } = scene.placed() as Placed;
    for (let at = 1; at < 24; at++) expect(along[at]).toBeGreaterThan(along[at - 1] as number);
  });

  it('is wound up again when somebody goes back in time', () => {
    const scene = open(page(20, 10));
    until(scene, 5000, 8);
    const { r } = scene.core();
    until(scene, 100, 5);
    expect(scene.core().r).toBeGreaterThan(r * 2);
    expect(scene.off(scene.slotOf(2))).toBe(1);
    for (const at of [3, 19, 20, 29]) expect(scene.off(scene.slotOf(at))).toBe(0);
    expect(scene.aim(100, 'done', null, FRAME)).toBe(false);
  });

  it('comes to rest soon, whatever is asked of it', () => {
    const scene = open(page(20, 60));
    for (const [time, lens] of [
      [5000, null],
      [5000, 'calls'],
      [900, null],
      [5000, 'leaks'],
    ] as const) {
      let frames = 0;
      for (; frames < 600; frames++) {
        const moves = [
          scene.aim(time, 'done', lens, FRAME),
          scene.wind(0, FRAME, box),
          scene.strands.step(FRAME),
        ];
        if (!moves.some(Boolean)) break;
      }
      expect(frames).toBeLessThan(390);
    }
  });
});
