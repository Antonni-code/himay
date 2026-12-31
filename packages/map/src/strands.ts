import type { Ball } from './ball.ts';
import { route } from './cord.ts';
import type { Table } from './table.ts';
import type { Leak } from './types.ts';
import type { V3 } from './vec.ts';

/** One loose yarn on the table: where it lies, in which dye, and what it carries. -1 is the site's own wool. */
export type Strand = { points: V3[]; dye: number; leak: Leak; dim: number; at: V3 };

/** All yarn that lies on the table: from ball to ball, and the loose end of the big one. */
export function strandsOf(table: Table, tail: V3[] | null): Strand[] {
  const balls = table.balls();
  const end = (one: Ball) => ({ x: one.x, y: one.y, r: one.r, z: one.r + one.up * 1.1 });
  const all = balls.flatMap((ball): Strand[] => {
    const { cord, root, dye, leak, dim, x, y } = ball;
    if (!cord) return [];
    const from = root.fixed ? end(table.parent(ball)) : null;
    const points = route(cord, from, end(ball), dye % 2 ? 1 : -1, dye % 3);
    return [{ points, dye, leak, dim, at: [x, y, 0] }];
  });
  const site = balls[0];
  if (!tail || !site) return all;
  // Before a page is taken apart, all dyes are still in there.
  const dye = site.files && table.begun() > 0 ? -1 : 0;
  return [{ points: tail, dye, leak: null, dim: site.dim, at: [site.x, site.y, 0] }, ...all];
}
