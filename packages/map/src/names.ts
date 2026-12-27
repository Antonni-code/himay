import type { Look } from './draw.ts';
import type { Labels } from './labels.ts';
import type { Scene } from './scene.ts';
import type { Colours, Mark } from './types.ts';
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
  /** In space a name waits until a thread of its bundle has left the ball. */
  const out = (loose: number[]): boolean =>
    loose.some((at) => {
      const [x, y] = scene.strands.end(scene.slotOf(at));
      return Math.hypot(x - cx, y - cy) > ball * 1.12;
    });
  // The owners with most to say get their name first; the rest only where there is room.
  const told = placed.bundles
    .map((bundle) => {
      const loose = bundle.marks.filter((at) => (marks[at] as Mark).start <= look.time);
      const seen = loose.map((at) => marks[at] as Mark);
      const bytes = seen.reduce((sum, mark) => sum + mark.bytes, 0);
      const count = seen.reduce((sum, mark) => sum + mark.members.length, 0);
      return { bundle, loose, seen, bytes, count, bad: seen.some((mark) => mark.leak === 'confirmed') };
    })
    .filter(({ loose }) => loose.length && (!see || out(loose)))
    .sort((a, b) => Number(b.bad) - Number(a.bad) || b.count - a.count);
  const most = placed.core.unit < 0.72 ? 6 : 24;
  /** How far a bundle is from where it was laid out. */
  const moved = (loose: number[]): [number, number] => {
    if (!see) return [0, 0];
    let [dx, dy, all] = [0, 0, 0];
    for (const at of loose) {
      const slot = scene.slotOf(at);
      const [x, y] = see(scene.strands.end(slot));
      // A thread that has only just left would drag the name back to the ball.
      const share = scene.off(slot) ** 4;
      dx += (x - (placed.x[at] as number)) * share;
      dy += (y - (placed.y[at] as number)) * share;
      all += share;
    }
    return all ? [dx / all, dy / all] : [0, 0];
  };
  const ways = told.map(({ loose }) => moved(loose));
  for (const [i, { bundle }] of told.entries()) {
    const [dx, dy] = ways[i] as [number, number];
    const [l, t, r, b] = bundle.edges;
    labels.avoid([l + dx, t + dy, r + dx, b + dy]);
  }
  for (const [i, { bundle, seen, bytes, count, bad }] of told.slice(0, most).entries()) {
    const { x, y, align } = bundle.label;
    const [dx, dy] = ways[i] as [number, number];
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
