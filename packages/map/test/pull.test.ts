import { describe, expect, it } from 'vitest';
import { toMarks } from '../src/index.ts';
import { createPull } from '../src/pull.ts';
import { items } from './given.ts';

const many = (count: number) => toMarks(items(count));
const FRAME = 1 / 60;

/** How many threads are out after every frame, until none is left. */
function run(count: number, more = false) {
  const pull = createPull();
  const marks = many(count);
  pull.whole();
  const out: number[] = [];
  do {
    const reach = pull.step(marks, 1000, FRAME, more);
    out.push(marks.filter(({ start }) => start <= reach).length);
  } while (pull.busy() && out.length < 2000);
  return out;
}

describe('pull', () => {
  it('lets the threads of a burst go one at a time', () => {
    const out = run(17);
    out.forEach((now, at) => {
      expect(now - (out[at - 1] ?? 0)).toBeLessThanOrEqual(1);
    });
    expect(out.at(-1)).toBe(17);
    expect(out.length * FRAME).toBeGreaterThan(1.5);
  });

  it('never keeps a busy page waiting for long', () => {
    const out = run(300);
    expect(out.at(-1)).toBe(300);
    expect(out.length * FRAME).toBeLessThan(6);
  });

  it('is at the asked moment once a finished page is apart, and goes back at once', () => {
    const pull = createPull();
    const marks = many(5);
    pull.whole();
    while (pull.step(marks, 900, FRAME, false) < 900);
    expect(pull.busy()).toBe(false);
    expect(pull.step(marks, 2, FRAME, false)).toBe(2);
    expect(pull.step(marks, 900, FRAME, false)).toBe(900);
  });

  it('holds what comes next while the page still loads', () => {
    const pull = createPull();
    pull.whole();
    for (let n = 0; n < 200; n++) pull.step(many(5), 1000, FRAME, true);
    expect(pull.busy()).toBe(false);
    const reach = pull.step(many(20), 1000, FRAME, true);
    expect(many(20).filter(({ start }) => start <= reach).length).toBeLessThan(7);
    expect(pull.busy()).toBe(true);
  });

  it('shows everything at once when nothing may travel', () => {
    const pull = createPull();
    pull.whole();
    expect(pull.step(many(50), 1000, null, true)).toBe(1000);
  });
});
