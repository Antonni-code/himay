import { describe, expect, it } from 'vitest';
import { type Item, toMarks } from '../src/index.ts';
import { layout } from '../src/layout.ts';
import { createPull } from '../src/pull.ts';
import { createScene } from '../src/scene.ts';

const item = (n: number): Item => ({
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
});
const many = (count: number) => toMarks(Array.from({ length: count }, (_, n) => item(n)));
const box = { w: 1200, h: 800, l: 372, r: 14, t: 22, b: 78 };
const FRAME = 1 / 60;

/** How many threads are out after every frame, until none is left. */
function run(count: number, more = false) {
  const pull = createPull();
  const marks = many(count);
  pull.whole();
  const out: number[] = [];
  do {
    const reach = pull.step(marks, 1000, FRAME, more);
    out.push(marks.filter(({ start }) => start <= reach).length);
  } while (pull.busy() && out.length < 2000);
  return out;
}

describe('pull', () => {
  it('lets the threads of a burst go one at a time', () => {
    const out = run(17);
    out.forEach((now, at) => {
      expect(now - (out[at - 1] ?? 0)).toBeLessThanOrEqual(1);
    });
    expect(out.at(-1)).toBe(17);
    expect(out.length * FRAME).toBeGreaterThan(1.5);
  });

  it('never keeps a busy page waiting for long', () => {
    const out = run(300);
    expect(out.at(-1)).toBe(300);
    expect(out.length * FRAME).toBeLessThan(6);
  });

  it('is at the asked moment once a finished page is apart, and goes back at once', () => {
    const pull = createPull();
    const marks = many(5);
    pull.whole();
    while (pull.step(marks, 900, FRAME, false) < 900);
    expect(pull.busy()).toBe(false);
    expect(pull.step(marks, 2, FRAME, false)).toBe(2);
    expect(pull.step(marks, 900, FRAME, false)).toBe(900);
  });

  it('holds what comes next while the page still loads', () => {
    const pull = createPull();
    pull.whole();
    for (let n = 0; n < 200; n++) pull.step(many(5), 1000, FRAME, true);
    expect(pull.busy()).toBe(false);
    const reach = pull.step(many(20), 1000, FRAME, true);
    expect(many(20).filter(({ start }) => start <= reach).length).toBeLessThan(7);
    expect(pull.busy()).toBe(true);
  });

  it('shows everything at once when nothing may travel', () => {
    const pull = createPull();
    pull.whole();
    expect(pull.step(many(50), 1000, null, true)).toBe(1000);
  });
});

describe('the ball', () => {
  it('gets smaller with every thread that leaves, and never grows when the report arrives', () => {
    const scene = createScene();
    const marks = many(40);
    scene.reset();
    scene.set(marks, layout({ marks, box }));
    const sizes = [-1, 0, 1, 5, 20].map((time) => {
      scene.aim(time, 'scanning', null);
      scene.wind(0, null, box);
      return scene.core().r;
    });
    for (const time of [20, 30, 39]) {
      scene.aim(time, 'done', null);
      scene.wind(0, null, box);
      sizes.push(scene.core().r);
    }
    sizes.forEach((r, at) => {
      if (at) expect(r).toBeLessThan(sizes[at - 1] as number);
    });
    expect(sizes.at(-1)).toBeCloseTo(scene.placed()?.core.r ?? 0, 3);
  });

  it('shrinks smoothly, and says when it is done', () => {
    const scene = createScene();
    const marks = many(40);
    scene.set(marks, layout({ marks, box }));
    scene.aim(-1, 'scanning', null);
    scene.wind(0, null, box);
    const whole = scene.core().r;
    expect(scene.aim(1000, 'done', null, FRAME)).toBe(true);
    scene.wind(0, FRAME, box);
    expect(whole - scene.core().r).toBeLessThan(whole * 0.05);
    let frames = 0;
    while (scene.aim(1000, 'done', null, FRAME) && frames < 600) {
      scene.wind(0, FRAME, box);
      frames++;
    }
    expect(frames).toBeLessThan(270);
    expect(scene.core().r).toBeCloseTo(scene.placed()?.core.r ?? 0, 3);
  });
});
