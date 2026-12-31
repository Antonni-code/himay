import type { Ball } from './ball.ts';
import { route } from './cord.ts';
import type { Table } from './table.ts';
import type { Loose } from './tail.ts';
import type { Leak } from './types.ts';
import type { V3 } from './vec.ts';

/** One loose yarn on the table: where it lies, in which dye, and what it carries. -1 is the site's own wool. */
export type Strand = {
  points: V3[];
  dye: number;
  leak: Leak;
  dim: number;
  at: V3;
  /** How far it has run along itself, in thicknesses. */
  slide: number;
};

/** All yarn that lies on the table: from ball to ball, and the loose end of the big one. */
export function strandsOf(table: Table, tail: Loose | null): Strand[] {
  const balls = table.balls();
  const end = (one: Ball) => ({ x: one.x, y: one.y, r: one.r, z: one.r + one.up * 1.1 });
  const all = balls.flatMap((ball): Strand[] => {
    const { cord, root, dye, leak, dim, x, y } = ball;
    if (!cord) return [];
    const from = root.fixed ? end(table.parent(ball)) : null;
    const points = route(cord, from, end(ball), dye % 2 ? 1 : -1, dye % 3);
    return [{ points, dye, leak, dim, at: [x, y, 0], slide: 0 }];
  });
  const site = balls[0];
  if (!tail || !site) return all;
  const loose: Strand = { ...tail, dye: -1, leak: null, dim: site.dim, at: [site.x, site.y, 0] };
  return [loose, ...all];
}
