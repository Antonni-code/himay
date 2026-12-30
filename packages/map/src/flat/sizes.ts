import { FINE, type Fibres, LONG, REACH, spin } from '../fibres.ts';

/** The same picture half as large, again and again, for yarn that is seen from further away. */
function smaller(first: Fibres): Fibres[] {
  const all = [first];
  for (let last = first; last.high > 2; all.push(last)) {
    const [wide, high] = [last.wide / 2, last.high / 2];
    const data = new Uint8ClampedArray(wide * high * 4);
    const row = last.wide * 4;
    for (let y = 0, o = 0; y < high; y++) {
      for (let x = 0; x < wide; x++) {
        const from = y * 2 * row + x * 8;
        for (let n = from; n < from + 4; n++, o++)
          data[o] =
            ((last.data[n] as number) +
              (last.data[n + 4] as number) +
              (last.data[n + row] as number) +
              (last.data[n + row + 4] as number)) /
            4;
      }
    }
    last = { data, wide, high };
  }
  return all;
}

let sizes: Fibres[] | null = null;
/** The one of them that fits yarn of so many pixels, and what to ask it. */
export function seenFrom(thick: number) {
  sizes ??= smaller(spin());
  const at = Math.max(0, Math.min(sizes.length - 1, Math.round(Math.log2(FINE / thick) - 0.2)));
  const { data, wide, high } = sizes[at] as Fibres;
  const [su, sv, mask] = [wide / LONG, high / (REACH * 2), wide - 1];
  return {
    data,
    /** Where a place on the yarn is: `along` in thicknesses, `across` 1 at its edge. */
    find(along: number, across: number): number {
      const v = ((across + REACH) * sv) | 0;
      return ((v < 0 ? 0 : v >= high ? high - 1 : v) * wide + (((along + 4096) * su) & mask)) * 4;
    },
    /** How much a loose fibre covers there. It is finer than a pixel, and what would get lost is made up for. */
    stray: (at: number): number => Math.min(1, (data[at + 3] as number) * (1.8 / 255)),
  };
}
