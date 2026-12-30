import { describe, expect, it } from 'vitest';
import { createSwell } from '../src/swell.ts';

const FRAME = 1 / 60;

describe('a drop under a pointer', () => {
  it('swells softly, gives way under a press, and never goes past its size', () => {
    const swell = createSwell();
    const goes = (slot: number | null) => {
      const sizes = [swell.at(3)];
      for (let n = 0; n < 60 && swell.step(slot, FRAME); n++) sizes.push(swell.at(3));
      return [...sizes, swell.at(3)];
    };
    const rises = goes(3);
    for (let n = 1; n < rises.length; n++) expect(rises[n]).toBeGreaterThanOrEqual(rises[n - 1] as number);
    const whole = rises.at(-1) as number;
    expect(whole).toBeGreaterThan(1.1);
    swell.press(true);
    const pressed = goes(3).at(-1) as number;
    expect(pressed).toBeLessThan(whole);
    expect(pressed).toBeGreaterThan(1);
    swell.press(false);
    const falls = goes(null);
    for (const size of falls) expect(size).toBeGreaterThanOrEqual(1);
    expect(falls.at(-1)).toBe(1);
  });

  it('is as large as it gets at once for somebody who wants no motion', () => {
    const swell = createSwell();
    expect(swell.step(1, null)).toBe(false);
    expect(swell.at(1)).toBeGreaterThan(1.1);
    expect(swell.step(null, null)).toBe(false);
    expect(swell.at(1)).toBe(1);
  });
});
