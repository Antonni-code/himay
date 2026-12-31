import { describe, expect, it } from 'vitest';
import { createGlass } from '../src/glass.ts';
import { createPanes, type Pane } from '../src/panes.ts';

const FRAME = 1 / 60;
const button = { x: 900, y: 20, w: 80, h: 44 };
const card: Pane = { id: 'sheet', x: 700, y: 90, w: 380, h: 500, round: 28, frost: 0.75, from: button };
type Panes = ReturnType<typeof createPanes>;
const edges = (panes: Panes, n = 0) => {
  const [x = 0, y = 0, w = 0, h = 0] = panes.pack().shape.slice(n * 4);
  return { l: x - w, t: y - h, r: x + w, b: y + h };
};
const place = { l: 700, t: 90, r: 1080, b: 590 };

describe('a pane of glass', () => {
  it('flows out of what was pressed, never too far, and comes to rest', () => {
    const panes = createPanes();
    panes.set([card]);
    const first = edges(panes);
    expect(first.l).toBeGreaterThanOrEqual(button.x);
    expect(first.r).toBeLessThanOrEqual(button.x + button.w);
    expect(first.b).toBeLessThanOrEqual(button.y + button.h);
    let steps = 0;
    let last = first;
    while (panes.step(FRAME) && steps < 400) {
      steps++;
      const now = edges(panes);
      // It only ever grows towards its place: nothing swings back.
      expect(now.l).toBeLessThanOrEqual(last.l + 0.01);
      expect(now.b).toBeGreaterThanOrEqual(last.b - 0.01);
      expect(now.l).toBeGreaterThan(place.l - 0.5);
      expect(now.b).toBeLessThan(place.b + 0.5);
      last = now;
    }
    expect(steps * FRAME).toBeLessThan(1.2);
    for (const side of ['l', 't', 'r', 'b'] as const) expect(last[side]).toBeCloseTo(place[side], 0);
    expect(panes.away().size).toBe(0);
  });

  it('says how far it still is from its place, so that words can go along', () => {
    const panes = createPanes();
    panes.set([card]);
    panes.step(FRAME);
    const [left = 0, , , bottom = 0] = panes.away().get('sheet') ?? [];
    expect(left).toBeCloseTo(edges(panes).l - place.l, 1);
    expect(bottom).toBeCloseTo(edges(panes).b - place.b, 1);
  });

  it('gets longer on a long way, but not so long that it covers everything', () => {
    const panes = createPanes();
    const bar = { id: 'form', x: 60, y: 620, w: 560, h: 72, round: 36, frost: 0.36 };
    panes.set([bar]);
    panes.settle();
    panes.set([{ ...bar, x: 180, y: 16, w: 520, h: 60 }]);
    let longest = 0;
    while (panes.step(FRAME)) longest = Math.max(longest, edges(panes).b - edges(panes).t);
    expect(longest).toBeGreaterThan(90);
    expect(longest).toBeLessThan(150);
  });

  it('goes back into what it came from, and is gone then', () => {
    const panes = createPanes();
    panes.set([card]);
    panes.settle();
    panes.set([]);
    for (let n = 0; n < 4; n++) panes.step(FRAME);
    expect(edges(panes).b).toBeLessThan(place.b - 20);
    let steps = 0;
    while (panes.step(FRAME) && steps < 200) steps++;
    expect(panes.pack().count).toBe(0);
  });
});

describe('the glass', () => {
  it('sends a wave from where it is pressed, and then lies still again', () => {
    const glass = createGlass();
    glass.set([{ ...card, from: undefined }]);
    glass.step(null);
    expect(glass.step(FRAME)).toBe(false);
    glass.press(800, 300);
    expect(glass.step(FRAME)).toBe(true);
    const [x, y, , much = 0] = glass.now().waves;
    expect([x, y]).toEqual([800, 300]);
    expect(much).toBeGreaterThan(0.3);
    let steps = 0;
    while (glass.step(FRAME) && steps < 400) steps++;
    expect(steps * FRAME).toBeLessThan(1.5);
    expect([...glass.now().waves]).toEqual(Array(8).fill(0));
  });

  it('is lit where the hand is, without flying there from where it was before', () => {
    const glass = createGlass();
    glass.point(500, 200);
    glass.step(FRAME);
    expect(glass.now().hand.slice(0, 2)).toEqual([500, 200]);
    for (let n = 0; n < 60; n++) glass.step(FRAME);
    expect(glass.now().hand[2]).toBeGreaterThan(0.95);
    expect(glass.step(FRAME)).toBe(false);
    glass.leave();
    for (let n = 0; n < 90; n++) glass.step(FRAME);
    expect(glass.now().hand[2]).toBeLessThan(0.02);
  });

  it('shows how it ends to whoever wants less motion', () => {
    const glass = createGlass();
    glass.set([card]);
    glass.press(10, 10);
    expect(glass.step(null)).toBe(false);
    expect(glass.away().size).toBe(0);
    expect([...glass.now().waves]).toEqual(Array(8).fill(0));
  });
});
