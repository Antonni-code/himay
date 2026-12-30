import { DYES } from './dye.ts';
import type { Scene } from './scene.ts';
import { createTag } from './tag.ts';
import type { Box, Colours, Mark } from './types.ts';

export type Chosen = {
  time: number;
  selected: string | null;
  focused: string | null;
  hover: string | null;
  still: boolean;
};
export type Tag = (id: string) => { name: string; value: string } | null;
type See = (point: [number, number, number]) => [number, number, number];

/** Seconds in which a ring closes around what was picked, and pixels it comes from. */
const [CLOSES, FROM] = [0.26, 12];

/** A ring around what is picked, and a small sheet with words for what is under the pointer or the keyboard. */
export function createRings(
  g: CanvasRenderingContext2D,
  colours: () => Colours,
  room: () => Box,
  words: Tag,
  see: See,
) {
  const tag = createTag(g, colours, room);
  /** How long each ring has been there. */
  const ages = new Map<string, number>();

  /** True while something of it is on its way. */
  return (scene: Scene, { time, selected, focused, hover, still }: Chosen, seconds: number): boolean => {
    const find = (id: string | null) => {
      const at = id === null ? undefined : scene.at(id);
      const mark = at === undefined ? undefined : scene.marks()[at];
      if (at === undefined || !mark || mark.start > time) return null;
      const slot = scene.slotOf(at);
      const [x, y, near] = see(scene.strands.end(slot));
      return { mark: mark as Mark, x, y, r: (scene.placed()?.r[at] ?? 0) * scene.swollen(slot) * near };
    };
    const { acc, leak, yarn, dyes } = colours();
    let moves = false;
    const ringed = [...new Set([selected, focused])];
    for (const id of ages.keys()) if (!ringed.includes(id)) ages.delete(id);
    for (const id of ringed) {
      const spot = find(id);
      if (!spot || !id) continue;
      const age = still ? 1 : Math.min(1, (ages.get(id) ?? 0) + seconds / CLOSES);
      ages.set(id, age);
      if (age < 1) moves = true;
      const open = (1 - age) ** 3;
      g.globalAlpha = 1 - open;
      g.strokeStyle = spot.mark.leak === 'confirmed' ? leak : acc;
      g.lineWidth = 2.5;
      g.beginPath();
      g.arc(spot.x, spot.y, spot.r + 5 + FROM * open, 0, Math.PI * 2);
      g.stroke();
      g.globalAlpha = 1;
    }
    const spoken = hover ?? focused;
    // The details already say it all about the selected one.
    const spot = spoken === selected ? null : find(spoken);
    const said = spot && spoken ? words(spoken) : null;
    const bundle = spot && scene.placed()?.bundles.find(({ owner }) => owner === spot.mark.owner);
    const dye = spot?.mark.self || !bundle ? yarn : (dyes[bundle.dye % DYES] ?? yarn);
    return tag(spot && said ? { ...said, ...spot, dye } : null, still ? null : seconds) || moves;
  };
}
