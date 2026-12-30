import { expect, it } from 'vitest';
import { createArrival } from '../src/flat/arrival.ts';

it('waits for a sharp ball, then appears once', () => {
  const { now } = createArrival();
  expect(now(100, false)).toBe(0);
  expect(now(400, false)).toBe(0);
  expect(now(416, true)).toBe(0);
  expect(now(576, true)).toBeCloseTo(0.5);
  expect(now(900, true)).toBe(1);
  // The threads may start anew later on. The drawing stays.
  expect(now(1000, false)).toBe(1);
});

it('does not wait for ever', () => {
  const { now } = createArrival();
  now(100, false);
  now(1700, false);
  expect(now(2100, false)).toBe(1);
});

it('is there at once where something was drawn before', () => {
  const { now } = createArrival();
  expect(now(100, false, true)).toBe(1);
  expect(now(200, false)).toBe(1);
});
