import type { Cord } from './cords.ts';
import { isRed, type Look } from './draw.ts';
import type { Scene } from './scene.ts';
import { chance, type Mark } from './types.ts';
import type { Point } from './vector.ts';

/** A possible leak is one red ply, twisted into yarn that keeps its own colour. In a confirmed one all of it is red. */
export const plyFor = (red: boolean, sure: boolean): 0 | 1 | 2 => (!red ? 0 : sure ? 2 : 1);

/** What there is to say about a whole cord: `sure` is a leak that is confirmed, `hot` something on it that is picked. */
export function stateOf(
  { bundle }: Cord,
  marks: Mark[],
  look: Look,
): Record<'red' | 'sure' | 'hot', boolean> {
  const seen = bundle.marks.map((at) => marks[at] as Mark).filter(({ start }) => start <= look.time);
  const red = seen.filter((mark) => isRed(mark, look));
  return {
    red: red.length > 0,
    sure: red.some(({ leak }) => leak === 'confirmed'),
    hot: seen.some(({ id }) => look.hot?.has(id)),
  };
}
/** How thick a cord is: a finer yarn than that of the site, and never too thick for the smallest drop on it. */
export const plyOf = (scene: Scene, { bundle }: Cord): number => {
  const r = scene.placed()?.r;
  let least = Number.POSITIVE_INFINITY;
  for (const at of bundle.marks) least = Math.min(least, r?.[at] ?? 9);
  return Math.max(1.6, Math.min(scene.thick() * 0.72, least * 1.35));
};

/** What leaves the page runs along its cord to whoever gets it, again and again. */
export function runners(scene: Scene, look: Look): { at: Point; r: number }[] {
  const { clock } = look;
  if (clock === null) return [];
  return [...scene.cords.all()].flatMap((cord) => {
    const { sure, hot } = stateOf(cord, scene.marks(), look);
    if (!sure || !cord.used || (look.hot && !hot)) return [];
    const ran = (clock * 0.5 + chance(cord.bundle.owner, 3)) % 1;
    const at = cord.line.at(cord.total - (cord.total - cord.front) * ran);
    return [{ at, r: plyOf(scene, cord) * 0.85 * Math.sqrt(Math.sin(Math.PI * ran)) }];
  });
}
