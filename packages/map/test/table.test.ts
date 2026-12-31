import { describe, expect, it } from 'vitest';
import type { Ball } from '../src/ball.ts';
import { type Mark, toMarks } from '../src/index.ts';
import { follow } from '../src/push.ts';
import { createTable, type Sight, type Table } from '../src/table.ts';
import type { Box } from '../src/types.ts';
import { dot, mix } from '../src/vec.ts';
import { BIG, readyFor } from '../src/wind.ts';
import { items } from './given.ts';

const FRAME = 1 / 30;
const wide: Box = { w: 1200, h: 800, l: 400, r: 16, t: 90, b: 110 };
const phone: Box = { w: 390, h: 844, l: 6, r: 6, t: 66, b: 250 };
const sight = (more: Partial<Sight> = {}): Sight => ({
  phase: 'done',
  time: 1e6,
  lens: null,
  hot: null,
  open: null,
  faced: null,
  over: null,
  pressed: false,
  ...more,
});
const lying = (table: Table) => table.balls().filter(({ self, cord }) => self || cord);
const placed = (marks: Mark[], box = wide, more: Partial<Sight> = {}) => {
  const table = createTable();
  table.set(marks);
  table.step(null, sight(more), box, null, null);
  return table;
};
/** How far two balls lie into each other. They touch above the table, so a small one may lie under the side of a large one. */
const inside = (a: Ball, b: Ball) => 2 * Math.sqrt(a.r * b.r) - Math.hypot(a.x - b.x, a.y - b.y);

describe('the table', () => {
  it('has one ball for the site and one for each company, side by side and on the table', () => {
    for (const box of [wide, phone]) {
      const table = placed(toMarks(items(60)), box);
      const balls = lying(table);
      expect(balls).toHaveLength(8);
      const { w, h } = table.area();
      balls.forEach((ball, n) => {
        expect(Math.abs(ball.x) + ball.r).toBeLessThan(w / 2 + 0.5);
        expect(Math.abs(ball.y) + ball.r).toBeLessThan(h / 2 + 0.5);
        for (const other of balls.slice(n + 1)) expect(inside(ball, other)).toBeLessThan(0.3);
      });
    }
  });

  // It lets some minutes pass on the table, which takes a busy computer a while.
  it('comes to rest whichever company is opened, also where yarn is caught between two balls', {
    timeout: 30_000,
  }, () => {
    const small: Box = { w: 920, h: 560, l: 416, r: 16, t: 86, b: 108 };
    for (const box of [small, wide, phone]) {
      const table = placed(toMarks(items(60)), box);
      for (const { owner } of table.balls()) {
        let steps = 0;
        while (table.step(FRAME, sight({ open: owner }), box, null, null) && steps < 1000) steps++;
        expect(steps, `${owner} at ${box.w}`).toBeLessThan(450);
      }
    }
  });

  it('gives a company its ball when its first file comes, while the ball of the site gets smaller', () => {
    const table = createTable();
    const marks = toMarks(items(40));
    table.set(marks);
    table.step(null, sight({ phase: 'empty', time: 0 }), wide, null, null);
    expect(lying(table)).toHaveLength(1);
    let [last, out] = [BIG, 1];
    for (let time = 0; time < 45; time += 0.25) {
      table.step(FRAME, sight({ phase: 'scanning', time }), wide, null, null);
      const { r } = table.balls()[0] as Ball;
      expect(r).toBeLessThanOrEqual(last + 1e-9);
      expect(lying(table).length).toBeGreaterThanOrEqual(out);
      [last, out] = [r, lying(table).length];
      const here = new Set(
        marks.filter(({ self, start }) => !self && start <= time).map(({ owner }) => owner),
      );
      expect(out).toBe(here.size + 1);
    }
    expect(last).toBeLessThan(BIG * 0.8);
  });

  it('comes to rest, so that drawing can stop', () => {
    const table = createTable();
    table.set(toMarks(items(60)));
    let steps = 0;
    while (table.step(FRAME, sight(), wide, null, null) && steps < 2000) steps++;
    expect(steps).toBeLessThan(600);
  });

  it('lets balls lie partly under glass, but no further', () => {
    const marks = toMarks(items(60));
    const far = (table: Table) => {
      const { w, h } = table.area();
      return Math.max(
        ...lying(table).map(({ x, y, r }) => Math.max(Math.abs(x) + r - w / 2, Math.abs(y) + r - h / 2)),
      );
    };
    const under = { l: 70, r: 70, t: 40, b: 40 };
    const [plain, wider] = [placed(marks), placed(marks, { ...wide, under })];
    expect(far(plain)).toBeLessThan(0.1);
    expect(far(wider)).toBeGreaterThan(0.5);
    const { under: most } = wider.area();
    expect(far(wider)).toBeLessThan(Math.max(most?.l ?? 0, most?.t ?? 0) + 0.1);
  });

  it('looks the same every time', () => {
    const run = () => {
      const table = createTable();
      table.set(toMarks(items(60)));
      for (let n = 0; n < 200; n++)
        table.step(FRAME, sight({ phase: 'scanning', time: n / 3 }), wide, null, null);
      return lying(table).map(({ owner, x, y, r, cord }) => ({ owner, x, y, r, cord }));
    };
    expect(run()).toEqual(run());
  });

  it('winds everything back into one ball for the next page', () => {
    const table = placed(toMarks(items(40)));
    table.set([]);
    const start = sight({ phase: 'scanning', time: Number.NEGATIVE_INFINITY });
    for (let n = 0; n < 240; n++) table.step(FRAME, start, wide, null, null);
    expect(table.balls()).toHaveLength(1);
    // Only the wool that held it together is off again, so the first company finds its yarn on top.
    expect(table.balls()[0]?.r).toBeCloseTo(readyFor(0, BIG), 1);
  });

  it('lets yarn run from one company to another while somebody looks at contacts', () => {
    const asked = items(12).map((each) => (each.id === 'r5' ? { ...each, initiator: 'r4' } : each));
    const table = placed(toMarks(asked), wide, { lens: 'calls' });
    const ball = table.balls().find(({ owner }) => owner === 'Service 5') as Ball;
    expect(table.parent(ball).owner).toBe('Service 4');
    const [first] = ball.cord as { x: number; y: number }[];
    const from = table.parent(ball);
    expect(Math.hypot((first?.x ?? 99) - from.x, (first?.y ?? 99) - from.y)).toBeLessThan(from.r);
    for (let n = 0; n < 60; n++) table.step(FRAME, sight(), wide, null, null);
    expect(table.parent(ball).self).toBe(true);
  });

  it('makes room around the ball that is looked at closely, also for its name', () => {
    const table = placed(toMarks(items(60)), wide, { open: 'Service 2' });
    const { ball, seen } = table.open() ?? {};
    expect(ball?.owner).toBe('Service 2');
    if (!seen) throw new Error('nothing is seen');
    for (const other of lying(table)) {
      if (other === ball) continue;
      const [dx, dy] = [Math.abs(other.x - seen.x), Math.abs(other.y - seen.y)];
      expect(dx > seen.w * 0.42 || dy > seen.h * 0.42).toBe(true);
    }
  });
});

describe('a hand', () => {
  it('takes a ball along, pushes others out of the way with it, and lets it roll home', () => {
    const table = placed(toMarks(items(60)));
    const [ball, other] = ['Service 1', 'Service 2'].map((name) =>
      table.balls().find(({ owner }) => owner === name),
    ) as [Ball, Ball];
    const [from, to] = [ball, other].map(({ x, y }) => [x, y]) as [[number, number], [number, number]];
    const far = ({ x, y }: Ball, at: [number, number]) => Math.hypot(x - at[0], y - at[1]);
    const hand = { x: to[0], y: to[1], vx: 0, vy: 0 };
    for (let n = 0; n < 40; n++) table.step(FRAME, sight(), wide, hand, { ball, dx: 0, dy: 0 });
    expect(far(ball, to)).toBeLessThan(1);
    expect(far(other, to)).toBeGreaterThan(3);
    expect(inside(ball, other)).toBeLessThan(0.5);
    let steps = 0;
    while (table.step(FRAME, sight(), wide, null, null) && steps < 1000) steps++;
    expect(far(ball, from)).toBeLessThan(6);
  });

  /** Moves the way a hand does: it sets off, and slows down before it arrives. */
  const reach = (table: Table, ball: Ball, seconds: number, beyond = 0) => {
    const [from, to] = [
      [ball.x - 24, ball.y - 10],
      [ball.x + 24 * beyond, ball.y + 10 * beyond],
    ] as const;
    let hand = { x: from[0] as number, y: from[1] as number, vx: 0, vy: 0 };
    for (let n = 1; n <= seconds * 60 + 6; n++) {
      const t = Math.min(1, n / (seconds * 60));
      const on = t * t * t * (10 - 15 * t + 6 * t * t);
      hand = follow(hand, mix(from[0], to[0], on), mix(from[1], to[1], on), 1 / 60);
      table.step(1 / 60, sight(), wide, hand, null);
    }
    return Math.hypot(ball.x - hand.x, ball.y - hand.y);
  };

  it('keeps a ball under the hand that reaches for it, and turns it there', () => {
    for (const seconds of [0.8, 0.5, 0.3]) {
      const table = placed(toMarks(items(60)));
      const ball = table.balls().find(({ owner }) => owner === 'Service 4') as Ball;
      const [way] = ball.axes;
      expect(reach(table, ball, seconds), `in ${seconds} s`).toBeLessThan(ball.r * 0.5);
      expect(dot(way, ball.axes[0])).toBeLessThan(0.999);
    }
  });

  it('takes a ball along when a hand swipes past', () => {
    const table = placed(toMarks(items(60)));
    const ball = table.balls().find(({ owner }) => owner === 'Service 4') as Ball;
    const { x, y } = ball;
    reach(table, ball, 0.3, 1);
    expect(Math.hypot(ball.x - x, ball.y - y)).toBeGreaterThan(0.6);
  });

  it('moves nothing by lying still on the table', () => {
    const table = placed(toMarks(items(60)));
    const before = lying(table).map(({ x, y }) => [x, y]);
    const hand = { x: 4, y: 4, vx: 0, vy: 0 };
    for (let n = 0; n < 30; n++) table.step(FRAME, sight(), wide, hand, null);
    lying(table).forEach(({ x, y }, n) => {
      expect(Math.hypot(x - (before[n]?.[0] ?? 99), y - (before[n]?.[1] ?? 99))).toBeLessThan(0.8);
    });
  });
});

it('keeps its places when a window only changes its shape a little', () => {
  const table = placed(toMarks(items(40)), phone);
  const homes = () => table.balls().map(({ home }) => home);
  const before = homes();
  table.step(FRAME, sight(), { ...phone, b: 520 }, null, null);
  expect(homes()).toEqual(before);
});
