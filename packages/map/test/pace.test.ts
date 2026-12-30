import { expect, it } from 'vitest';
import { createPace } from '../src/pace.ts';

it('draws coarser on a slow computer, flat on a very slow one, and is not fooled by a browser that saves power', () => {
  const run = (gap: (density: number) => number, frames = 400) => {
    const pace = createPace(2);
    for (let n = 0; n < frames; n++) {
      const now = pace.pass(gap(pace.density()));
      if (now === 'flat' || now === 'stuck') return now;
    }
    return pace.density();
  };
  expect(run(() => 1 / 60)).toBe(2);
  expect(run(() => 1 / 30)).toBe(2);
  expect(run((density) => 0.012 * density ** 2)).toBe(1);
  expect(run((density) => 0.045 * density)).toBe(0.5);
  expect(run(() => 0.09)).toBe('flat');
  expect(run(() => 0.4)).toBe('stuck');
});

it('gives up soon when even the coarsest picture would take too long, but never at the first stumble', () => {
  const [hopeless, hopeful] = [createPace(1), createPace(2)];
  expect([hopeless.coarser(8), hopeless.coarser(8)]).toEqual(['changed', 'flat']);
  expect([hopeful.coarser(3), hopeful.coarser(2), hopeful.density()]).toEqual(['changed', 'changed', 1]);
});

it('says nothing about a computer by its first moments, when the browser is still busy with the page', () => {
  const pace = createPace(2);
  for (const gap of [0.4, 0.5, 0.3, 0.3]) expect(pace.pass(gap)).toBe('same');
  for (let n = 0; n < 200; n++) expect(pace.pass(1 / 60)).toBe('same');
  expect(pace.density()).toBe(2);
});
