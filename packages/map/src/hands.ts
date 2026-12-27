import type { Depth } from './depth.ts';
import type { Scene } from './scene.ts';
import type { ViewState } from './state.ts';
import type { Poke } from './strands.ts';
import { type Box, isWhole } from './types.ts';
import type { Winding } from './winding.ts';

type Around = {
  scene: Scene;
  winding: Winding;
  kick: () => void;
  depth: () => Depth | null;
  state: () => ViewState;
  box: () => Box;
};

/** What a person can do to the thread with a pointer or a key. Only the drawing in space knows these. */
export function createHands({ scene, winding, kick, depth, state, box }: Around) {
  let finger: [number, number] | null = null;
  return {
    /** The strands under the pointer give way, as long as the ball is whole. */
    poke(): Poke | null {
      const { r } = scene.core();
      const at = finger && isWhole(state().phase) ? depth()?.camera.touch(...finger, r) : null;
      return at ? { at, reach: r * 0.42, push: r * 34 } : null;
    },
    moves: {
      /** Follows a pointer over the page: the light, the lean of the map, and the strands of the ball it parts. */
      follow(x: number, y: number, mouse: boolean) {
        const space = depth();
        if (!space || state().still) return;
        finger = mouse ? [x, y] : null;
        space.point(x, y);
        const { w, h } = box();
        const much = isWhole(state().phase) ? 0.32 : 0.07;
        space.camera.lean((x / w - 0.5) * much, (0.5 - y / h) * much);
        kick();
      },
      turn(dx: number, dy: number, passed: number) {
        depth()?.camera.drag(dx, dy, passed);
        kick();
      },
      letGo() {
        depth()?.camera.release();
        kick();
      },
      front() {
        depth()?.camera.front();
        kick();
      },
      /** A tug at the thread, for every key someone types into the address. */
      pluck(push: number) {
        if (!depth() || state().still) return;
        const core = scene.core();
        if (core.r) scene.strands.pluck(core, push);
        winding.wake();
        kick();
      },
    },
  };
}
