import { expect, it } from 'vitest';
import { print, type Words } from '../src/ink.ts';

/** Writes down what is printed where, in letters that are all half as wide as they are high. */
const printed = (words: Words, width: number, height: number) => {
  const all: { text: string; y: number; size: number }[] = [];
  const g = {
    canvas: { width, height },
    font: '',
    clearRect() {},
    measureText: (text: string) => ({ width: text.length * 100 }),
    fillText(text: string, _: number, y: number) {
      all.push({ text, y, size: Number(/(\d+(\.\d+)?)px/.exec(this.font)?.[1]) });
    },
  };
  print(g as unknown as CanvasRenderingContext2D, words, { sans: 'sans', type: '#fff' });
  return all;
};

it('keeps every line on its part of the table, also what stands under a short name', () => {
  for (const [w, h] of [
    [2048, 1200],
    [2048, 700],
    [1100, 1600],
  ] as const)
    for (const lines of [['PAY'], ['METRICS'], ['LONG', 'NAME'], ['SOME', 'OTHER', 'NAME']])
      for (const apart of [true, false]) {
        const all = printed({ lines, small: '1 file, 0.2 KB', at: 0.9, room: 0.68, apart }, w, h);
        expect(all).toHaveLength(lines.length + 1);
        for (const { text, y, size } of all) {
          expect(y - size * 0.73, text).toBeGreaterThanOrEqual(0);
          // Capitals stand on the line, other letters reach below it.
          expect(y + (lines.includes(text) ? 0 : size * 0.2), text).toBeLessThanOrEqual(h);
        }
      }
});
