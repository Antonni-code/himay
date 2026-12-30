import { describe, expect, it } from 'vitest';
import { DYES } from '../src/dye.ts';
import { BIG, COMPANY, goneAt, LEAST, MOST, readyFor, SITE, STEP, shown, sizeOf } from '../src/wind.ts';

const dyeOnTop = (r: number) =>
  SITE.rounds[Math.floor(goneAt(SITE, r) / SITE.threads + 1e-6) * SITE.threads * 8 + 4];

describe('a ball', () => {
  it('is wound the same way every time, round by round, and never the same way twice in a row', () => {
    expect(SITE.poles.length * SITE.threads).toBe(SITE.count);
    for (const { poles } of [SITE, COMPANY])
      poles.forEach((pole, n) => {
        expect(Math.hypot(...pole)).toBeCloseTo(1, 5);
        const [x, y, z] = poles[n + 1] ?? [9, 9, 9];
        expect(Math.hypot(pole[0] - x, pole[1] - y, pole[2] - z)).toBeGreaterThan(0.3);
      });
  });

  it('loses rounds from the outside as it gets smaller, and always has enough left to look full', () => {
    expect(goneAt(SITE, BIG)).toBe(0);
    let last = -1;
    for (let r = BIG; r > 2; r -= 0.4) {
      const [from, many] = shown(SITE, r, goneAt(SITE, r));
      expect(from).toBeGreaterThan(last);
      expect(from + many).toBeLessThanOrEqual(SITE.count);
      expect(many).toBeGreaterThan(SITE.threads * 3);
      last = from;
    }
  });

  it('has the yarn of whoever comes next on top', () => {
    let r = BIG;
    for (let n = 0; n < 20; n++) {
      const next = readyFor(n, r - STEP * 0.5);
      expect(next).toBeLessThan(r);
      expect(dyeOnTop(next)).toBe(n % DYES);
      r = next;
    }
    // Under the dyed yarn there is only the site's own, so nobody waits for a colour there.
    expect(readyFor(3, 5)).toBe(5);
  });

  it('is larger the more a company sends, but never too small to see or too large for the table', () => {
    const sizes = [0, 900, 40_000, 900_000, 4_000_000, 90_000_000].map(sizeOf);
    expect(sizes[0]).toBe(LEAST);
    expect(sizes.at(-1)).toBe(MOST);
    expect([...sizes].sort((a, b) => a - b)).toEqual(sizes);
  });
});
