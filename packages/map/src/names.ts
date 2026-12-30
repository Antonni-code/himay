import { stateOf } from './cord-look.ts';
import type { Cord } from './cords.ts';
import type { Look } from './draw.ts';
import type { Labels } from './labels.ts';
import type { Scene } from './scene.ts';
import { K } from './strands.ts';
import type { Colours, Mark } from './types.ts';
import { size } from './words.ts';

type See = (point: [number, number, number]) => [number, number, number];
/** A name waits until its cord is drawn out this far. */
const OUT = 0.6;

/** Writes who each cord belongs to. In space, `see` says where a point of it is on the screen. */
export function names(scene: Scene, look: Look, c: Colours, labels: Labels, see: See | null = null): void {
  const marks = scene.marks();
  const placed = scene.placed();
  if (!placed) return;
  // The owners with most to say get their name first; the rest only where there is room.
  const told = [...scene.cords.all()]
    .filter(({ front, total, used }) => used && total - front > total * OUT)
    .map((cord) => {
      const { bundle } = cord;
      const seen = bundle.marks.map((at) => marks[at] as Mark).filter(({ start }) => start <= look.time);
      const bytes = seen.reduce((sum, mark) => sum + mark.bytes, 0);
      const count = seen.reduce((sum, mark) => sum + mark.members.length, 0);
      return { bundle, seen, bytes, count, box: around(cord, placed.r, see), ...stateOf(cord, marks, look) };
    })
    .filter(({ seen }) => seen.length)
    .sort((a, b) => Number(b.sure) - Number(a.sure) || b.count - a.count);
  const most = placed.core.unit < 0.72 ? 6 : 24;
  for (const { box } of told) labels.avoid(box);
  threads(scene, labels, see);
  told.slice(0, most).forEach(({ bundle, seen, bytes, count, sure, box }, at) => {
    const { owner, label } = bundle;
    const faded = look.hot && !seen.some((mark) => look.hot?.has(mark.id));
    labels.write({
      name: owner.length > 26 ? `${owner.slice(0, 25)}…` : owner,
      value: `${count} · ${size(bytes)}`,
      box,
      side: label,
      outwards: ((box[0] + box[2]) / 2 - placed.core.x) / (placed.core.coil.x * 0.7),
      colour: sure ? c.leak : c.ink,
      alpha: faded ? 0.35 : 1,
      // The sheet over one of its drops says whose that is.
      hides: owner === look.told,
      // On a page with a crowd of services a thread runs nearly everywhere. The list has all the names.
      spare: told.length > most && at > 2 && !sure,
    });
  });
}

/** Tells the names where yarn lies, so that they keep off it. */
function threads({ rope, cords, links, strands }: Scene, labels: Labels, see: See | null): void {
  const points = strands.points();
  const tell = (slots: number[]) => {
    for (const slot of slots)
      for (let k = 1; k < K; k++) {
        const j = (slot * K + k) * 4;
        const x = points[j] as number;
        const y = points[j + 1] as number;
        const seen = see?.([x, y, points[j + 2] as number]);
        labels.thread(seen ? seen[0] : x, seen ? seen[1] : y);
      }
  };
  tell(rope.slots);
  for (const { slots, used } of cords.all()) tell(slots.slice(0, used));
  tell(links.slots());
}

/** Left, top, right and bottom of where the drops of a cord hang once they are all there. */
function around(
  { bundle, line }: Cord,
  radius: Float32Array,
  see: See | null,
): [number, number, number, number] {
  const { marks, places } = bundle;
  const box: [number, number, number, number] = [1e9, 1e9, -1e9, -1e9];
  marks.forEach((mark, i) => {
    const [px, py, pz] = line.at(places[i] as number);
    const [x, y, near] = see ? see([px, py, pz]) : [px, py, 1];
    const r = (radius[mark] as number) * near;
    box[0] = Math.min(box[0], x - r);
    box[1] = Math.min(box[1], y - r);
    box[2] = Math.max(box[2], x + r);
    box[3] = Math.max(box[3], y + r);
  });
  return box;
}
