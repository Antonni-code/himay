import type { Look } from './draw.ts';
import type { Labels } from './labels.ts';
import type { Scene } from './scene.ts';
import type { Bundle, Colours, Mark } from './types.ts';
import { size } from './words.ts';

/** Writes who each bundle belongs to. In space, `see` says where a point of it is on the screen. */
export function names(
  scene: Scene,
  look: Look,
  c: Colours,
  labels: Labels,
  see?: (point: [number, number, number]) => [number, number, number],
): void {
  const marks = scene.marks();
  const placed = scene.placed();
  if (!placed) return;
  const { x: cx, y: cy, r: ball } = scene.core();
  /** In space a name waits until its bundle has left the ball. */
  const out = ({ marks: [at = 0] }: Bundle): boolean => {
    const [x, y, z] = scene.strands.end(scene.slotOf(at));
    return Math.hypot(x - cx, y - cy, z) > ball * 1.12;
  };
  // The owners with most to say get their name first; the rest only where there is room.
  const told = placed.bundles
    .map((bundle) => {
      const seen = bundle.marks.map((at) => marks[at] as Mark).filter((mark) => mark.start <= look.time);
      const bytes = seen.reduce((sum, mark) => sum + mark.bytes, 0);
      const count = seen.reduce((sum, mark) => sum + mark.members.length, 0);
      return { bundle, seen, bytes, count, bad: seen.some((mark) => mark.leak === 'confirmed') };
    })
    .filter(({ seen, bundle }) => seen.length && (!see || out(bundle)))
    .sort((a, b) => Number(b.bad) - Number(a.bad) || b.count - a.count);
  const most = placed.core.unit < 0.72 ? 6 : 24;
  /** How far a bundle is from where it was laid out. */
  const moved = (bundle: Bundle): [number, number] => {
    if (!see) return [0, 0];
    let [dx, dy] = [0, 0];
    for (const at of bundle.marks) {
      const [x, y] = see(scene.strands.end(scene.slotOf(at)));
      dx += (x - (placed.x[at] as number)) / bundle.marks.length;
      dy += (y - (placed.y[at] as number)) / bundle.marks.length;
    }
    return [dx, dy];
  };
  for (const { bundle } of told) {
    const [dx, dy] = moved(bundle);
    const [l, t, r, b] = bundle.edges;
    labels.avoid([l + dx, t + dy, r + dx, b + dy]);
  }
  for (const { bundle, seen, bytes, count, bad } of told.slice(0, most)) {
    const { x, y, align } = bundle.label;
    const [dx, dy] = moved(bundle);
    const faded = look.hot && !seen.some((mark) => look.hot?.has(mark.id));
    const name = bundle.owner.length > 26 ? `${bundle.owner.slice(0, 25)}…` : bundle.owner;
    labels.write(
      name,
      `${count} · ${size(bytes)}`,
      x + dx,
      y + dy,
      align,
      bad ? c.leak : c.ink,
      faded ? 0.35 : 1,
    );
  }
}
