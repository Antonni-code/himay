import { describe, expect, it } from 'vitest';
import type { Ball } from '../src/ball.ts';
import { drape, long, part } from '../src/drape.ts';
import { createRoll, STROKED, THROWN } from '../src/roll.ts';
import { LAYERS, skinOf } from '../src/skin.ts';
import { apart, meets, touch } from '../src/touch.ts';
import { add, dot, type V3 } from '../src/vec.ts';
import { SITE, YARN } from '../src/wind.ts';

const FRAME = 1 / 60;
const AXES = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];
const ball = (more: Partial<Ball> = {}) =>
  ({
    self: true,
    x: 0,
    y: 0,
    up: 0,
    r: 10,
    dim: 0,
    plain: 0,
    axes: AXES,
    tip: [0, 0, 1],
    parted: 0,
    sunk: 0,
    winding: SITE,
    ...more,
  }) as unknown as Ball;
const still = { alone: false, pressed: false };
/** How far its front has gone to the right. */
const right = ({ axes }: Ball) => Math.atan2(axes[2]?.[0] ?? 0, axes[2]?.[2] ?? 1);

describe('a hand on the ball', () => {
  it('takes the ball along as far as it goes, and not further when it rests', () => {
    const [roll, one] = [createRoll(), ball()];
    for (let n = 0; n < 30; n++) {
      roll.by(0.02, 0, THROWN);
      roll.step(one, FRAME, { alone: false, pressed: true });
    }
    for (let n = 0; n < 90; n++) roll.step(one, FRAME, { alone: false, pressed: true });
    expect(Math.abs(right(one))).toBeGreaterThan(0.58);
    expect(Math.abs(right(one))).toBeLessThan(0.85);
  });

  it('lets it roll on after a throw, always slower, until it lies still. It never swings back', () => {
    const far = (stops: number) => {
      const [roll, one] = [createRoll(), ball()];
      for (let n = 0; n < 10; n++) {
        roll.by(0.03, 0, stops);
        roll.step(one, FRAME, still);
      }
      let [at, all, last, steps] = [right(one), 0, Number.POSITIVE_INFINITY, 0];
      while (roll.step(one, FRAME, still) && steps++ < 900) {
        const now = right(one);
        const by = Math.atan2(Math.sin(now - at), Math.cos(now - at));
        expect(by).toBeGreaterThanOrEqual(-1e-6);
        if (steps > 40) expect(by).toBeLessThanOrEqual(last + 1e-6);
        [at, last, all] = [now, by, all + by];
      }
      expect(steps).toBeLessThan(900);
      return all;
    };
    expect(far(THROWN)).toBeGreaterThan(far(STROKED) * 1.5);
  });

  it('turns by itself while somebody is there, and stops some seconds later', () => {
    const [roll, one] = [createRoll(), ball()];
    let steps = 0;
    while (roll.step(one, FRAME, { alone: true, pressed: false }) && steps < 1800) steps++;
    expect(steps * FRAME).toBeGreaterThan(5);
    expect(steps * FRAME).toBeLessThan(20);
    roll.stay();
    expect(roll.step(one, FRAME, { alone: true, pressed: false })).toBe(true);
  });

  it('parts the yarn, sinks in when it presses, and leaves it as it was. It never bounces', () => {
    const one = ball();
    const run = (at: V3 | null, pressed: boolean) => {
      let [steps, parted, sunk] = [0, one.parted, one.sunk];
      while (touch(one, at, pressed, FRAME) && steps++ < 400) {
        for (const [now, was, to] of [
          [one.parted, parted, at ? 1 : 0],
          [one.sunk, sunk, at && pressed ? 1 : 0],
        ] as const)
          expect(Math.abs(now - to)).toBeLessThanOrEqual(Math.abs(was - to) + 1e-9);
        [parted, sunk] = [one.parted, one.sunk];
      }
      expect(steps).toBeLessThan(200);
    };
    run([0, 0, 1], false);
    expect([one.parted, one.sunk]).toEqual([1, 0]);
    run([0.6, 0, 0.8], true);
    expect([one.parted, one.sunk]).toEqual([1, 1]);
    run(null, false);
    expect([one.parted, one.sunk]).toEqual([0, 0]);
  });

  it('finds the place on the ball that somebody points at', () => {
    const [x, y, z] = meets(ball(), [4, 0, 60], [0, 0, -1]);
    expect(x).toBeCloseTo(0.4);
    expect(y).toBeCloseTo(0);
    expect(z).toBeGreaterThan(0.9);
  });
});

describe('windings under a finger', () => {
  it('go apart where it is, less the deeper they lie, and not at all far beside it', () => {
    const [first, second, beside, third] = apart(1, [0, 1, 9, -2], [6, 6, 6, 6]) as [
      number,
      number,
      number,
      number,
    ];
    expect(first).toBeCloseTo(2.1);
    expect(second).toBeLessThan(first);
    expect(third).toBeLessThan(second);
    expect(beside).toBe(0);
    expect(apart(0, [0, 1], [6, 6])).toEqual([0, 0]);
  });

  it('change by little when it moves by little, so nothing jumps', () => {
    for (let to = -8; to < 8; to += 0.05) {
      const [a, b] = [apart(1, [to, 0], [6, 6]), apart(1, [to + 0.05, 0], [6, 6])];
      for (const [n, wide] of a.entries()) expect(Math.abs(wide - (b[n] as number))).toBeLessThan(0.1);
    }
  });
});

describe('the loose end', () => {
  const lies: V3[] = Array.from({ length: 20 }, (_, n) => [-60 + n * 3, -8, YARN]);
  const one = ball({ x: 0, y: 0 });
  const { way, ring } = drape(lies, one, [0, 0, 70]);

  it('comes from the table onto the ball in one piece, without a gap or a kink', () => {
    expect(way[0]?.[0]).toBeCloseTo(-60, 0);
    const steps = way.slice(1).map((p, n) => add(p, way[n] as V3, -1));
    const sizes = steps.map((by) => Math.hypot(...by));
    expect(Math.max(...sizes)).toBeLessThan((long(way) / steps.length) * 2.5);
    for (const [n, by] of steps.slice(1).entries()) {
      const before = steps[n] as V3;
      expect(dot(by, before) / (sizes[n + 1] as number) / (sizes[n] as number)).toBeGreaterThan(0.6);
    }
    for (const [, , z] of way) expect(z).toBeGreaterThan(0);
  });

  it('ends on the winding that it goes on in', () => {
    const end = add(way.at(-1) as V3, [one.x, one.y, one.r], -1);
    expect(Math.hypot(...end)).toBeCloseTo(one.r - YARN, 0);
    expect(Math.abs(dot(ring.pole, end)) / one.r).toBeLessThan(0.03);
    expect(dot(ring.pole, ring.foot)).toBeCloseTo(0);
  });

  it('is wound up from its far end', () => {
    const half = part(way, 0.5);
    expect(long(half)).toBeLessThan(long(way) * 0.75);
    expect(half.at(-1)).toEqual(way.at(-1));
  });

  it('lies over all other bands', () => {
    const paints = { own: [1, 1, 1] as const, dyes: [], red: [1, 0, 0] as const, leaking: 0 };
    const { bands } = skinOf(one, paints as never, ring);
    expect(bands).toHaveLength(LAYERS * 16);
    expect(bands[7]).toBe(1);
    expect(bands[16 + 7]).toBe(SITE.threads);
    for (const [n, v] of ring.pole.entries()) expect(bands[n]).toBeCloseTo(v);
  });
});
