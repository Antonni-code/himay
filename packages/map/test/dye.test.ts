import { expect, it } from 'vitest';
import { dyes } from '../src/dye.ts';

const file = (owner: string, start: number, self = false) => ({ owner, start, self });

it('gives every service its own colour, in the order in which they were asked first', () => {
  const list = [file('This site', 0, true), file('Fonts', 40), file('Maps', 20), file('Fonts', 10)];
  expect([...dyes(list)]).toEqual([
    ['Fonts', 0],
    ['Maps', 1],
  ]);
});
