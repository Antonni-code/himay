import type { Depth } from './depth.ts';
import type { Scene } from './scene.ts';
import type { ViewState } from './state.ts';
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
  return {
    moves: {
      /** Follows a pointer over the page: the light and the lean of the map. */
      follow(x: number, y: number) {
        const space = depth();
        if (!space || state().still) return;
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
        scene.strands.pluck(scene.rope.slots, push * 2.4);
        winding.pull(push / 90);
        kick();
      },
    },
  };
}
