import { expect, it } from 'vitest';
import { createLabels } from '../src/labels.ts';

const FRAME = 1 / 60;
function page() {
  const said: { text: string; x: number; y: number; alpha: number }[] = [];
  const g = {
    globalAlpha: 1,
    measureText: (text: string) => ({ width: text.length * 8 }),
    strokeText() {},
    fillText(text: string, x: number, y: number) {
      said.push({ text, x, y, alpha: g.globalAlpha });
    },
  };
  const labels = createLabels(
    g as unknown as CanvasRenderingContext2D,
    () => ({
      bg: '',
      ink: '',
      mute: '',
      acc: '',
      leak: '',
      yarn: '',
      sheet: '',
      sans: '',
      mono: '',
      dyes: [],
    }),
    () => ({ w: 1000, h: 800, l: 0, r: 0, t: 0, b: 0 }),
  );
  const box: [number, number, number, number] = [480, 380, 520, 420];
  const write = (seconds: number | null, threads: [number, number][] = []) => {
    said.length = 0;
    labels.clear(seconds);
    labels.avoid(box);
    for (const [x, y] of threads) labels.thread(x, y);
    const place = { name: 'Service', value: '3 · 9 KB', box, side: 'right' as const, outwards: 1 };
    labels.write({ ...place, colour: 'ink', alpha: 1 });
    return said[0];
  };
  return { write, labels };
}
/** A thread that comes in from the right. */
const thread = Array.from({ length: 30 }, (_, n): [number, number] => [522 + n * 8, 400]);

it('puts a name where it belongs, and on another side when a thread runs there', () => {
  expect(page().write(null)?.x).toBe(529);
  const moved = page().write(null, thread);
  const covers = thread.some(
    ([x, y]) => x > (moved?.x ?? 0) && x < (moved?.x ?? 0) + 64 && Math.abs(y - (moved?.y ?? 0)) < 14,
  );
  expect(covers).toBe(false);
});

it('fades a name out and in again on the other side, and never drags it through its drops', () => {
  const { write, labels } = page();
  for (let n = 0; n < 30; n++) write(FRAME);
  expect(labels.moves()).toBe(false);
  const seen = Array.from({ length: 60 }, () => write(FRAME, thread));
  const places = new Set(seen.map((one) => `${one?.x.toFixed()} ${one?.y.toFixed()}`));
  expect(places.size).toBe(2);
  expect(Math.min(...seen.map((one) => one?.alpha ?? 1))).toBeLessThan(0.1);
  expect(seen.at(-1)?.alpha).toBe(1);
  expect(labels.moves()).toBe(false);
});
