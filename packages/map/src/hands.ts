import type { Grip } from './grip.ts';
import type { Found } from './state.ts';

/**
 * What a hand can do with the view. `whole` says whether there is only the one ball so far, `kick` draws again, and
 * `stir` also lets the balls look for their places.
 */
export function handsOn(grip: Grip, whole: () => boolean, kick: () => void, stir: () => void) {
  return {
    near: (x: number, y: number, reach: number): Found => (whole() ? null : grip.near(x, y, reach)),
    grabs: grip.grabs,
    point(x: number, y: number) {
      grip.point(x, y, whole());
      kick();
    },
    leave() {
      grip.leave();
      kick();
    },
    press(x: number, y: number) {
      grip.press(x, y);
      stir();
    },
    drag(dx: number, dy: number, x: number, y: number) {
      grip.drag(dx, dy, x, y, whole());
      stir();
    },
    letGo() {
      grip.letGo();
      stir();
    },
  };
}
