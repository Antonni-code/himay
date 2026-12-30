import { expect, it } from 'vitest';
import { FINE, REACH, spin } from '../src/fibres.ts';
import { seenFrom } from '../src/flat/sizes.ts';

const { data, wide, high } = spin();
const at = (x: number, y: number) => (y * wide + x) * 4;
/** The row of a place across the yarn, which has its edge at 1. */
const row = (across: number) => Math.round((across + REACH) * (FINE / 2) - 0.5);

it('spins yarn that is closed in the middle, and has single loose fibres beside it', () => {
  const covered = (across: number) => {
    let sum = 0;
    for (let x = 0; x < wide; x++) sum += (data[at(x, row(across)) + 3] as number) / 255;
    return sum / wide;
  };
  for (const across of [-0.7, 0, 0.7]) expect(covered(across)).toBe(1);
  for (const across of [-1.3, 1.3]) {
    expect(covered(across)).toBeGreaterThan(0.01);
    expect(covered(across)).toBeLessThan(0.25);
  }
  expect(covered(1.98)).toBeLessThan(0.02);
  expect(high).toBe(FINE * REACH);
});

it('goes round without a seam, and has three plies that lie across it', () => {
  const light = (x: number) => data[at((x + wide) % wide, row(0)) + 2] as number;
  let [step, seam] = [0, 0];
  for (let x = 1; x < wide; x++) step = Math.max(step, Math.abs(light(x) - light(x - 1)));
  seam = Math.abs(light(0) - light(-1));
  expect(seam).toBeLessThanOrEqual(step);
  // Between two plies the yarn turns away along its length. Four times round with three plies makes twelve.
  let [turns, last] = [0, 1];
  for (let x = 0; x < wide; x += 8) {
    let lean = 0;
    for (let n = -12; n <= 12; n++) lean += (data[at((x + n + wide) % wide, row(0)) + 1] as number) - 127.5;
    const now = Math.abs(lean) < 120 ? last : Math.sign(lean);
    if (now !== last) turns++;
    last = now;
  }
  expect(turns).toBeGreaterThanOrEqual(22);
  expect(turns).toBeLessThanOrEqual(26);
});

it('is the same for everybody, and is found in the size that fits', () => {
  expect(spin().data).toEqual(data);
  expect(seenFrom(FINE).data.length).toBe(data.length);
  expect(seenFrom(FINE / 4).data.length).toBe(data.length / 16);
  const { find } = seenFrom(FINE);
  expect(find(0, 0)).toBe(at(0, high / 2));
  expect(find(-1, 0)).toBe(at(wide - FINE, high / 2));
});
