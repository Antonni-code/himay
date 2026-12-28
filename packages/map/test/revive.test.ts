import { afterEach, beforeEach, expect, it, vi } from 'vitest';

type Lost = (slow: boolean) => void;
const card = vi.hoisted(() => ({
  works: true,
  made: 0,
  freed: 0,
  sizes: [] as number[][],
  lost: null as unknown,
}));
vi.mock('../src/depth.ts', () => ({
  createDepth: (_: unknown, { onLost }: { onLost: Lost }) => {
    card.made++;
    if (!card.works) return null;
    card.lost = onLost;
    return {
      resize: (...size: number[]) => card.sizes.push(size),
      panes: () => {},
      solid: () => {},
      stop: () => card.freed++,
    };
  },
}));

import { createSpace } from '../src/space.ts';

const heard: Record<string, () => void> = {};
const page = { hidden: false, shown: 0, now: [] as boolean[] };
const lose: Lost = (slow) => (card.lost as Lost)(slow);
const start = () => {
  const host = {
    replaceChildren: (...all: unknown[]) => (page.shown = all.length),
  } as unknown as HTMLElement;
  return createSpace(host, { fixed: false, changed: (deep) => page.now.push(deep) });
};

beforeEach(() => {
  vi.useFakeTimers();
  Object.assign(card, { works: true, made: 0, freed: 0, sizes: [], lost: null });
  Object.assign(page, { hidden: false, shown: 0, now: [] });
  const listen = (name: string, call: () => void) => (heard[name] = call);
  vi.stubGlobal('addEventListener', listen);
  vi.stubGlobal('removeEventListener', (name: string) => delete heard[name]);
  vi.stubGlobal('document', {
    createElement: () => ({}),
    addEventListener: listen,
    removeEventListener: (name: string) => delete heard[name],
    get hidden() {
      return page.hidden;
    },
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('comes back by itself when the graphics card has dropped the drawing, at the same size', async () => {
  const space = start();
  space.resize(800, 600, 2);
  await vi.advanceTimersByTimeAsync(10);
  expect([page.now, page.shown]).toEqual([[true], 1]);
  lose(false);
  expect([space.now(), page.shown, card.freed]).toEqual([null, 0, 1]);
  await vi.advanceTimersByTimeAsync(400);
  expect(space.now()).not.toBeNull();
  expect(page.now).toEqual([true, false, true]);
  expect(card.sizes).toEqual([
    [800, 600, 2],
    [800, 600, 2],
  ]);
});

it('keeps trying for some minutes, then waits until somebody comes back to the page', async () => {
  card.works = false;
  const space = start();
  await vi.advanceTimersByTimeAsync(600_000);
  expect(page.now).toEqual([false]);
  expect(card.made).toBe(7);
  card.works = true;
  page.hidden = true;
  heard.visibilitychange?.();
  expect(space.now()).toBeNull();
  page.hidden = false;
  heard.focus?.();
  expect(space.now()).not.toBeNull();
});

it('gives a computer that was too slow one other chance, and then leaves it in peace', async () => {
  const space = start();
  lose(true);
  heard.focus?.();
  await vi.advanceTimersByTimeAsync(30_000);
  expect(space.now()).toBeNull();
  await vi.advanceTimersByTimeAsync(31_000);
  expect(space.now()).not.toBeNull();
  lose(true);
  await vi.advanceTimersByTimeAsync(600_000);
  expect([space.now(), card.made]).toEqual([null, 2]);
});

it('stops for good', async () => {
  const space = start();
  lose(false);
  space.stop();
  await vi.advanceTimersByTimeAsync(600_000);
  expect([card.made, Object.keys(heard)]).toEqual([1, []]);
});
