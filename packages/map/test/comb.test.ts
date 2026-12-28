import { describe, expect, it } from 'vitest';
import { createComb } from '../src/comb.ts';
import type { Mark } from '../src/index.ts';
import { layout } from '../src/layout.ts';
import { createRipple } from '../src/ripple.ts';
import { createScene } from '../src/scene.ts';
import type { Point } from '../src/vector.ts';

const box = { w: 1200, h: 800, l: 372, r: 14, t: 22, b: 78 };
const FRAME = 1 / 60;
const see = ([x, y]: Point): [number, number, number] => [x, y, 1];

/** A page that has come to rest: twelve files of its own and nine of one service. */
function rested() {
  const marks = Array.from({ length: 21 }, (_, n): Mark => {
    const self = n < 12;
    const mark = { id: `r${n}`, owner: self ? 'This site' : 'Service', self, bytes: 9000 };
    return { ...mark, start: n * 20, end: n * 20 + 90, leak: null, members: [`r${n}`], parent: null };
  });
  const scene = createScene();
  scene.reset();
  scene.set(marks, layout({ marks, box }));
  const step = () => {
    const moves = [scene.aim(9000, 'done', null, FRAME), scene.wind(0, FRAME, box)];
    return moves.some(Boolean);
  };
  for (let n = 0; n < 900 && step(); n++);
  const cord = scene.cords.of('Service') as NonNullable<ReturnType<typeof scene.cords.of>>;
  return { scene, step, cord, comb: createComb(scene) };
}
const rests = (step: () => boolean) => {
  let frames = 0;
  while (step() && frames < 900) frames++;
  return frames;
};

describe('the long yarn', () => {
  it('carries a push along as a wave, and comes to rest', () => {
    const ripple = createRipple();
    ripple.push(0.2, 0, 500);
    const far = { near: 0, later: 0 };
    let frames = 0;
    for (; ripple.step(FRAME, 3000, 2800) && frames < 900; frames++) {
      const there = Math.abs(ripple.at(0.6)[1]);
      if (frames < 12) far.near = Math.max(far.near, there);
      else far.later = Math.max(far.later, there);
    }
    expect(far.near).toBeLessThan(0.05);
    expect(far.later).toBeGreaterThan(0.5);
    expect(frames).toBeLessThan(240);
    expect(ripple.at(0.2)).toEqual([0, 0]);
  });

  it('stays in bounds however hard it is pushed and however short it is', () => {
    const ripple = createRipple();
    for (let n = 0; n < 60; n++) {
      ripple.push(0.5, 9000, -9000);
      ripple.step(0.25, 60, 50);
      expect(Math.abs(ripple.at(0.5)[0])).toBeLessThanOrEqual(46);
    }
  });

  it('is plucked by a pointer that passes, and takes its drops along', () => {
    const { scene, step, comb } = rested();
    const [x, y] = scene.rope.at(scene.rope.fed() * 0.5);
    const before = scene.strands.points().slice();
    expect(comb.pass(x + 40, y + 40, 80, 80, see)).toBe(true);
    for (let n = 0; n < 5; n++) step();
    const moved = scene.strands.points().map((value, i) => Math.abs(value - (before[i] as number)));
    expect(Math.max(...moved)).toBeGreaterThan(3);
    expect(rests(step)).toBeLessThan(300);
    expect(comb.pass(20, 20, 5, 5, see)).toBe(false);
  });
});

describe('a cord', () => {
  it('comes along when a hand pulls at its end, the further the harder, and swings back', () => {
    const { scene, step, cord, comb } = rested();
    const [x, y] = [cord.x, cord.y];
    expect(comb.take(x, y, 12, see)).toBe(true);
    comb.pull(100, 0, see);
    for (let n = 0; n < 60; n++) step();
    const once = cord.x - x;
    expect(once).toBeGreaterThan(50);
    expect(once).toBeLessThan(100);
    comb.pull(900, 0, see);
    for (let n = 0; n < 60; n++) step();
    expect(cord.x - x).toBeLessThan(once * 4);
    comb.letGo();
    let least = 1e9;
    let frames = 0;
    for (; step() && frames < 900; frames++) least = Math.min(least, cord.x - x);
    // Past its place and back.
    expect(least).toBeLessThan(-5);
    expect(frames).toBeLessThan(420);
    expect(Math.hypot(cord.x - x, cord.y - y)).toBeLessThan(1);
    expect(scene.placed()).not.toBeNull();
  });

  it('is not held by a hand that closes on nothing', () => {
    const { comb } = rested();
    expect(comb.take(20, 20, 12, see)).toBe(false);
    expect(comb.pull(50, 0, see)).toBe(false);
  });
});
