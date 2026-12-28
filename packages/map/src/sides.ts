import type { Bundle } from './types.ts';

export type Edges = [left: number, top: number, right: number, bottom: number];
/** Where the first line of a name begins, and what it costs to stand there: 0 is where it belongs. */
export type Side = { x: number; y: number; cost: number };

/** How far a name moves up or down beside its drops to get out of the way. */
const NUDGES = [0, -16, 16, -32, 32];

/** Every place for a name `wide` pixels long next to the drops it is for. `outwards` is below 0 on the left of the yarn. */
export function sides([l, t, r, b]: Edges, wide: number, first: Bundle['label'], outwards: number): Side[] {
  const [cx, cy] = [(l + r) / 2, (t + b) / 2];
  // Over or under a few drops a name leans outwards, away from the yarn and what hangs on that.
  const small = r - l < 90;
  const leans = small && Math.abs(outwards) > 1 ? Math.sign(outwards) : 0;
  const found: Side[] = [];
  for (const [side, x] of [['right', r + 9] as const, ['left', l - 9 - wide] as const])
    for (const by of NUDGES)
      found.push({ x, y: cy - 3 + by, cost: (side === first ? 0 : 1.2) + Math.abs(by) / 40 });
  for (const [side, y] of [['over', t - 26] as const, ['under', b + 20] as const])
    for (const lean of [0, -1, 1]) {
      const x = lean ? (lean < 0 ? r + 6 - wide : l - 6) : cx - wide / 2;
      found.push({ x, y, cost: (side === first ? 0 : 1) + (lean === leans ? 0 : 0.5) });
    }
  return found;
}
