import type { Scene } from './scene.ts';

type Spot = [x: number, y: number, z: number];

/** The mark under a point of the screen, no further away than `reach`. */
export function nearest(
  scene: Scene,
  time: number,
  see: (point: Spot) => Spot,
  [x, y]: [number, number],
  reach: number,
): string | null {
  let best: string | null = null;
  let least = reach;
  scene.marks().forEach((mark, at) => {
    if (mark.start > time) return;
    const [mx, my, near] = see(scene.strands.end(scene.slotOf(at)));
    const far = Math.max(0, Math.hypot(mx - x, my - y) - (scene.placed()?.r[at] ?? 0) * near);
    if (far >= least) return;
    least = far;
    best = mark.id;
  });
  return best;
}
