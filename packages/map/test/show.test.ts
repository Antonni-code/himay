import { expect, it, vi } from 'vitest';
import { type Mark, toMarks } from '../src/index.ts';
import { createShow, type Moment } from '../src/show.ts';
import type { Sight } from '../src/table.ts';
import type { Box, Phase } from '../src/types.ts';
import { colours, items } from './given.ts';

vi.mock('../src/ink.ts', () => ({
  createInk: () => ({ again() {}, fit() {}, say() {}, step: () => false }),
}));

const FRAME = 1 / 30;
const tail: Box['tail'] = [
  [-60, 700],
  [300, 640],
  [600, 600],
  [800, 400],
];
const box: Box = { w: 1280, h: 760, l: 340, r: 16, t: 90, b: 110, tail };
const at = (phase: Phase, more: Partial<Sight> = {}, dark = false): Moment => ({
  sight: {
    phase,
    time: 1e9,
    lens: null,
    hot: null,
    open: null,
    faced: null,
    over: null,
    pressed: false,
    ...more,
  },
  box: phase === 'scanning' ? { ...box, tail: undefined } : box,
  hand: null,
  held: null,
  colours: {
    ...colours,
    dark,
    tables: ['rgb(74, 42, 154)', 'rgb(240, 169, 184)', ...colours.tables.slice(2)],
  },
  host: 'shop.example',
  straight: false,
  over: null,
  still: false,
});
const shown = (marks: Mark[]) => {
  const show = createShow();
  show.table.set(marks);
  return show;
};

it('lays out the loose end under the glass, winds it up for a scan, and comes to rest', () => {
  const show = shown(toMarks(items(20)));
  expect(show.step(null, at('done')).scene.tail).not.toBeNull();
  const ends = () => show.step(FRAME, at('scanning')).scene.tail;
  let steps = 0;
  while (ends() && steps < 60) steps++;
  expect(steps * FRAME).toBeLessThan(0.8);
  steps = 0;
  while (show.step(FRAME, at('done')).moves && steps < 900) steps++;
  expect(steps).toBeLessThan(900);
  const back = show.step(FRAME, at('done')).scene.tail;
  // From out of sight at one end to the ball at the other.
  expect(back?.[0]?.[0]).toBeLessThan(-10);
  const site = show.table.balls()[0];
  expect(
    Math.hypot((back?.at(-1)?.[0] ?? 99) - (site?.x ?? 0), (back?.at(-1)?.[1] ?? 99) - (site?.y ?? 0)),
  ).toBeLessThan((site?.r ?? 0) * 1.3);
});

it('asks for milky glass over a pale table, also in the dark', () => {
  const marks = toMarks(items(20));
  const [first, second] = [...new Set(marks.filter(({ self }) => !self).map(({ owner }) => owner))];
  const pale = (dark: boolean, open: string | null) => {
    const show = shown(marks);
    show.step(null, at('done', {}, dark));
    const { scene, pale: is } = show.step(null, at('done', { open }, dark));
    expect(scene.tone).toBe(is ? 1 : 0);
    return is;
  };
  expect(pale(false, null)).toBe(true);
  expect(pale(true, null)).toBe(false);
  expect(pale(true, first as string)).toBe(false);
  expect(pale(true, second as string)).toBe(true);
});
