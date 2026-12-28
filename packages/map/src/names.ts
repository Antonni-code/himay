import { stateOf } from './cord-look.ts';
import type { Cord } from './cords.ts';
import type { Look } from './draw.ts';
import type { Labels } from './labels.ts';
import type { Scene } from './scene.ts';
import type { Colours, Mark } from './types.ts';
import { size } from './words.ts';

type See = (point: [number, number, number]) => [number, number, number];
/** A name waits until its cord is drawn out this far. */
const OUT = 0.6;

/** Writes who each cord belongs to. In space, `see` says where a point of it is on the screen. */
export function names(
  scene: Scene,
  look: Look,
  c: Colours,
  labels: Labels,
  see: See = ([x, y]) => [x, y, 1],
): void {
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
  for (const { bundle, seen, bytes, count, sure, box } of told.slice(0, most)) {
    const [l, t, r, b] = box;
    const { owner, label } = bundle;
    const faded = look.hot && !seen.some((mark) => look.hot?.has(mark.id));
    const name = owner.length > 26 ? `${owner.slice(0, 25)}…` : owner;
    const off = (l + r) / 2 - placed.core.x;
    // Over or under a few drops a name leans outwards, away from the yarn and what hangs on that.
    const leans = r - l < 90 && Math.abs(off) > placed.core.coil.x * 0.7;
    const [x, align]: [number, 'left' | 'right' | 'center'] =
      label === 'left'
        ? [l - 9, 'right']
        : label === 'right'
          ? [r + 9, 'left']
          : !leans
            ? [(l + r) / 2, 'center']
            : off < 0
              ? [r + 6, 'right']
              : [l - 6, 'left'];
    const y = label === 'over' ? t - 26 : label === 'under' ? b + 20 : (t + b) / 2 - 3;
    labels.write(name, `${count} · ${size(bytes)}`, x, y, align, sure ? c.leak : c.ink, faded ? 0.35 : 1);
  }
}

/** Left, top, right and bottom of where the drops of a cord hang once they are all there. */
function around({ bundle, line }: Cord, radius: Float32Array, see: See): [number, number, number, number] {
  const { marks, places } = bundle;
  const box: [number, number, number, number] = [1e9, 1e9, -1e9, -1e9];
  marks.forEach((mark, i) => {
    const [px, py, pz] = line.at(places[i] as number);
    const [x, y, near] = see([px, py, pz]);
    const r = (radius[mark] as number) * near;
    box[0] = Math.min(box[0], x - r);
    box[1] = Math.min(box[1], y - r);
    box[2] = Math.max(box[2], x + r);
    box[3] = Math.max(box[3], y + r);
  });
  return box;
}
