import type { Look } from './draw.ts';
import type { Scene } from './scene.ts';
import { K } from './strands.ts';

/** How firmly a drop keeps its shape, and how soon it stops trembling. */
const FIRM = 260;
const CALMS = 9;
/** Water that hangs on a thread is always a little longer than it is wide. */
const REST = 0.07;

type Shape = { x: number; y: number; much: number; speed: number };

/** What moves is drawn out along its way, and trembles when it stops: that is how one sees that a drop is water. */
export function createJelly() {
  const known = new Map<number, Shape>();
  const way: [number, number] = [1, 0];

  return {
    /** False once every drop has its shape. */
    step(scene: Scene, look: Look, seconds: number | null): boolean {
      let moves = false;
      scene.marks().forEach((mark, at) => {
        const slot = scene.slotOf(at);
        if (mark.start > look.time || !scene.off(slot)) {
          known.delete(slot);
          return;
        }
        const [x, y] = scene.strands.end(slot);
        const one = known.get(slot) ?? { x, y, much: 0.5, speed: 0 };
        known.set(slot, one);
        const quick = seconds ? Math.hypot(x - one.x, y - one.y) / seconds : 0;
        [one.x, one.y] = [x, y];
        const goal = REST + Math.min(0.26, quick / 1800);
        if (seconds === null) [one.much, one.speed] = [REST, 0];
        else {
          const steps = Math.ceil(seconds / 0.012);
          for (let n = 0; n < steps; n++) {
            const h = seconds / steps;
            one.speed += (FIRM * (goal - one.much) - CALMS * one.speed) * h;
            one.much += one.speed * h;
          }
        }
        if (Math.abs(one.much - goal) + Math.abs(one.speed) * 0.05 > 0.004) moves = true;
      });
      return moves;
    },
    /** Which way a drop is drawn out on the screen, as long as it is much. Along its thread, or across it when it bounces. */
    form(slot: number, points: Float32Array): [number, number] {
      const j = (slot * K + K - 1) * 4;
      way[0] = (points[j] as number) - (points[j - 4] as number);
      way[1] = (points[j + 1] as number) - (points[j - 3] as number);
      const much = known.get(slot)?.much ?? REST;
      const by = Math.abs(much) / (Math.hypot(way[0], way[1]) || 1);
      return much < 0 ? [-way[1] * by, way[0] * by] : [way[0] * by, way[1] * by];
    },
  };
}
