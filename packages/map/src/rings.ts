import type { Labels } from './labels.ts';
import type { Scene } from './scene.ts';
import type { Colours, Mark } from './types.ts';

type Chosen = { time: number; selected: string | null; focused: string | null; hover: string | null };
export type Tag = (id: string) => { name: string; value: string } | null;

/** Rings around what is chosen, and one sheet with words for the mark under the pointer or the keyboard. */
export function rings(
  g: CanvasRenderingContext2D,
  scene: Scene,
  chosen: Chosen,
  colours: Colours,
  labels: Labels,
  tag: Tag,
  see: (point: [number, number, number]) => [number, number, number],
): void {
  const find = (id: string | null) => {
    const at = id === null ? undefined : scene.at(id);
    const mark = at === undefined ? undefined : scene.marks()[at];
    if (at === undefined || !mark || mark.start > chosen.time) return null;
    const [x, y, near] = see(scene.strands.end(scene.slotOf(at)));
    return { mark: mark as Mark, x, y, r: (scene.placed()?.r[at] ?? 0) * near };
  };
  for (const id of [chosen.selected, chosen.focused, chosen.hover]) {
    const spot = find(id);
    if (!spot) continue;
    g.strokeStyle = spot.mark.leak === 'confirmed' ? colours.leak : colours.acc;
    g.lineWidth = 2;
    g.beginPath();
    g.arc(spot.x, spot.y, spot.r + 4, 0, Math.PI * 2);
    g.stroke();
  }
  const spoken = chosen.hover ?? chosen.focused;
  const spot = find(spoken);
  // The details already say it all about the selected one.
  const words = spot && spoken && spoken !== chosen.selected ? tag(spoken) : null;
  if (spot && words) labels.tag(words.name, words.value, spot.x, spot.y - spot.r - 12);
}
