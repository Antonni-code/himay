import { createComb } from './comb.ts';
import type { Depth } from './depth.ts';
import type { Scene } from './scene.ts';
import type { ViewState } from './state.ts';
import { type Box, isWhole } from './types.ts';
import type { Point } from './vector.ts';
import type { Winding } from './winding.ts';

type Around = {
  scene: Scene;
  winding: Winding;
  kick: () => void;
  /** The same, when a cord has to move too. */
  stir: () => void;
  depth: () => Depth | null;
  state: () => ViewState;
  box: () => Box;
};

/** What a person can do to the thread with a pointer or a key. */
export function createHands({ scene, winding, kick, stir, depth, state, box }: Around) {
  /** A point of the page, in radii of the ball from its middle. */
  const onBall = (x: number, y: number): [number, number] => {
    const core = scene.core();
    return [(x - core.x) / Math.max(1, core.r), (y - core.y) / Math.max(1, core.r)];
  };
  const comb = createComb(scene);
  const see = (p: Point) => depth()?.camera.see(p) ?? ([p[0], p[1], 1] as [number, number, number]);
  let then = 0;
  let pointer: [number, number] | null = null;
  return {
    /** Before every picture: yarn leans to the pointer, unless that is on the ball. */
    lean() {
      const { still, phase } = state();
      comb.lean(still || isWhole(phase) || scene.touch.on() ? null : pointer, see);
    },
    moves: {
      /** Follows a pointer over the page: the light, the lean of the map, and the ball that rolls under it. */
      follow(x: number, y: number, at: number) {
        if (state().still) return;
        const whole = isWhole(state().phase);
        const by = scene.touch.move(...onBall(x, y));
        const passed = Math.max(0.008, (at - then) / 1000);
        then = at;
        pointer = [x, y];
        if (by && whole) scene.ball.roll(by[0] / passed, by[1] / passed);
        const space = depth();
        if (space) {
          space.point(x, y);
          const { w, h } = box();
          const much = whole ? 0.32 : 0.07;
          space.camera.lean((x / w - 0.5) * much, (0.5 - y / h) * much);
        }
        if (whole) kick();
        else stir();
      },
      /** A finger that comes down on the ball or a drop squeezes it, and on yarn it takes hold of that. */
      press(x: number, y: number, reach: number) {
        scene.swell.press(true);
        if (scene.touch.press(...onBall(x, y))) kick();
        else if (!state().still) comb.take(x, y, reach, see);
      },
      /** The pointer has left the page, or was a finger that is up again. */
      leave() {
        scene.touch.leave();
        pointer = null;
        stir();
      },
      /** Pulls at the yarn it holds, or else turns everything in space. */
      turn(dx: number, dy: number, passed: number) {
        if (comb.pull(dx, dy, see)) return stir();
        depth()?.camera.drag(dx, dy, passed);
        kick();
      },
      letGo() {
        comb.letGo();
        depth()?.camera.release();
        scene.touch.letGo();
        scene.swell.press(false);
        stir();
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
