import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createBall } from '../src/ball.ts';
import { DYES } from '../src/dye.ts';
import { type Weave, wound } from '../src/flat/bands.ts';
import { createCrew, cuts, type Done, type Piece, work } from '../src/flat/crew.ts';
import { weave } from '../src/flat/weave.ts';

const wool: [number, number, number] = [0.8, 0.7, 0.6];
const look: Weave = {
  ball: wound(createBall()),
  yarns: Array.from({ length: DYES * 2 + 1 }, () => wool),
  dark: true,
  touch: { x: 0, y: 0, much: 0 },
};

/** Helpers that work when they are told to. */
class Helper {
  static all: Helper[] = [];
  static broken = false;
  onmessage?: (event: { data: Done }) => void;
  onerror?: () => void;
  todo: Piece[] = [];
  over = false;
  constructor() {
    Helper.all.push(this);
  }
  postMessage(piece: Piece) {
    this.todo.push(piece);
  }
  terminate() {
    this.over = true;
  }
  static work() {
    for (let round = 0; round < 40; round++)
      for (const helper of Helper.all)
        for (const piece of helper.todo.splice(0)) helper.onmessage?.({ data: work(piece) });
  }
}
/** What was done to the pictures: cleared, or which row a piece was put on. */
let drawn: ('clear' | number)[] = [];
beforeEach(() => {
  Helper.all = [];
  drawn = [];
  const context = {
    clearRect: () => drawn.push('clear'),
    putImageData: (_: ImageData, __: number, row: number) => drawn.push(row),
  };
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => context }) });
  vi.stubGlobal('ImageData', class {});
  vi.stubGlobal('navigator', { hardwareConcurrency: 6 });
});
afterEach(() => vi.unstubAllGlobals());
const crew = () => createCrew(() => new Helper() as unknown as Worker);

it('cuts a ball so that every helper has as much of it', () => {
  const rows = cuts(402, 200, 8);
  expect(rows[0]).toBe(0);
  expect(rows.at(-1)).toBe(402);
  expect(rows).toHaveLength(9);
  const heights = rows.slice(1).map((row, n) => row - (rows[n] as number));
  // At the poles there is less of it in a row.
  expect(heights[0]).toBeGreaterThan((heights[4] as number) * 1.8);
});

it('draws in pieces what one thread would draw at once', () => {
  const whole = new Uint8ClampedArray(82 * 82 * 4);
  weave(whole, 82, 40, look);
  const rows = cuts(82, 40, 5);
  const pieces = rows
    .slice(1)
    .flatMap((to, n) => [...work({ job: 1, side: 82, r: 40, look, from: rows[n] as number, to }).data]);
  expect(Uint8ClampedArray.from(pieces)).toEqual(whole);
});

it('shows the last picture until the next one is done, and gets fine once the ball lies still', () => {
  const { picture } = crew();
  expect(picture({ key: 'a', finest: 60, look })).toBeNull();
  Helper.work();
  expect(picture({ key: 'b', finest: 60, look })).toMatchObject({ coarse: true });
  Helper.work();
  for (let n = 0; n < 6; n++) {
    picture({ key: 'b', finest: 60, look });
    Helper.work();
  }
  expect(picture({ key: 'b', finest: 60, look })).toMatchObject({ r: 60, coarse: false });
  expect(Helper.all).toHaveLength(4);
});

it('leaves nothing of the picture before around a ball that got smaller', () => {
  const { picture } = crew();
  for (const finest of [60, 58, 56, 54]) {
    picture({ key: String(finest), finest, look });
    Helper.work();
  }
  const begins = drawn.flatMap((what, n) => (what === 0 ? [n] : []));
  expect(begins).toHaveLength(4);
  // Its pieces come back in any order, but none before the picture was cleared.
  const pictures = drawn.join().split('clear').slice(1);
  expect(pictures).toHaveLength(4);
  for (const pieces of pictures) expect(pieces.match(/\d+/g)).toHaveLength(12);
});

it('does not believe a browser that hides how many cores there are', () => {
  vi.stubGlobal('navigator', { hardwareConcurrency: 2, brave: {} });
  crew().picture({ key: 'a', finest: 60, look });
  expect(Helper.all).toHaveLength(6);
});

it('says that there is no picture when a helper cannot start, and sends the others home', () => {
  const { picture } = crew();
  picture({ key: 'a', finest: 60, look });
  Helper.all[1]?.onerror?.();
  expect(Helper.all.every(({ over }) => over)).toBe(true);
  expect(picture({ key: 'a', finest: 60, look })).toBeNull();
  expect(Helper.all).toHaveLength(4);
});
