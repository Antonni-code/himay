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

/** What a person can do to the thread with a pointer or a key. */
export function createHands({ scene, winding, kick, depth, state, box }: Around) {
  /** A point of the page, in radii of the ball from its middle. */
  const onBall = (x: number, y: number): [number, number] => {
    const core = scene.core();
    return [(x - core.x) / Math.max(1, core.r), (y - core.y) / Math.max(1, core.r)];
  };
  let then = 0;
  return {
    moves: {
      /** Follows a pointer over the page: the light, the lean of the map, and the ball that rolls under it. */
      follow(x: number, y: number, at: number) {
        if (state().still) return;
        const whole = isWhole(state().phase);
        const by = scene.touch.move(...onBall(x, y));
        const passed = Math.max(0.008, (at - then) / 1000);
        then = at;
        if (by && whole) scene.ball.roll(by[0] / passed, by[1] / passed);
        const space = depth();
        if (space) {
          space.point(x, y);
          const { w, h } = box();
          const much = whole ? 0.32 : 0.07;
          space.camera.lean((x / w - 0.5) * much, (0.5 - y / h) * much);
        }
        kick();
      },
      /** A finger that comes down on the ball squeezes it. */
      press(x: number, y: number) {
        if (scene.touch.press(...onBall(x, y))) kick();
      },
      /** The pointer has left the page, or was a finger that is up again. */
      leave() {
        scene.touch.leave();
        kick();
      },
      turn(dx: number, dy: number, passed: number) {
        depth()?.camera.drag(dx, dy, passed);
        kick();
      },
      letGo() {
        depth()?.camera.release();
        scene.touch.letGo();
        kick();
      },
      front() {
        depth()?.camera.front();
        kick();
      },
      /** A tug at the thread, for every key someone types into the address. */
      pluck(push: number) {
        if (state().still) return;
        scene.strands.pluck(scene.rope.slots, push * 2.4);
        winding.pull(push / 90);
        kick();
      },
    },
  };
}
