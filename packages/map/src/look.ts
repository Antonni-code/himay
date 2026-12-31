import { between, createEye, type Eye, type Place } from './eye.ts';
import type { Table } from './table.ts';
import type { Box } from './types.ts';
import { add, mix, type V3 } from './vec.ts';

export type Rows = [x: number, y: number, w: number, h: number];
export type View = {
  eye: Eye;
  /** How far away things are sharp. */
  focus: number;
  /** How far what is not sharp is blurred. The words are read from the start, so then it is little. */
  blur: number;
  /** Where words are printed, and the middle and the size of what the lamp has to light. */
  words: Rows;
  at: V3;
  wide: number;
};

/** The first picture: the ball fills its part of the screen. */
const first = (ratio: number): Place => ({
  aim: [0, -0.1, 8.6],
  lean: 0.5,
  far: 45 * Math.max(1, 0.98 / ratio),
});
/** The part of the table that lies under a part of the screen. */
const under = (eye: Eye, { l, r, t, b }: NonNullable<Box['words']>): Rows => {
  const [x, y] = eye.hit(l, b);
  return [x, y, eye.hit(r, b)[0] - x, eye.hit((l + r) / 2, t)[1] - y];
};

/** From where the table is seen. `straight` looks down from above, for drawing without a graphics card. */
export function lookAt(table: Table, box: Box, straight = false): View {
  const { w, h, tall } = table.area();
  const ratio = (box.w - box.l - box.r) / (box.h - box.t - box.b);
  const [begun, near, open] = [table.begun(), table.near(), table.open()];
  const all: Place = { aim: [0, -h * 0.01, 0], lean: 0.36, far: h * 2 };
  let place = between(first(ratio), all, begun);
  const room = table.room();
  const side = tall ? 0.45 : 0.42;
  let words: Rows = [-room.w * side, -room.h * 0.49, room.w * side * 2, room.h * 0.98];
  const [r, top] = open ? [open.ball.r, open.ball] : [mix(9, 4, begun), { x: 0, y: 0 }];
  let wide = mix(26, 0.6 * Math.max(w, h), begun);
  let at: V3 = [0, 0, 0];
  if (open) {
    const { x, y, w: vw, h: vh } = open.seen;
    place = between(place, { aim: [x, y, 0], lean: 0.44, far: vh * 2 }, near);
    if (room.seen) {
      const to = room.seen;
      words = [to.x - to.w * 0.46, to.y - to.h * 0.5, to.w * 0.92, to.h * 0.36];
    }
    wide = mix(wide, 0.75 * Math.max(vw, vh), near);
    at = [x * near, y * near, 0];
  }
  if (straight) place = { ...place, lean: 0 };
  const eye = createEye(place, box);
  if (begun < 0.02 && box.words) words = under(eye, box.words);
  const sharp: V3 = [top.x * near, top.y * near, r * 1.3];
  return { eye, focus: Math.hypot(...add(eye.at, sharp, -1)), blur: mix(5, 11, near), words, at, wide };
}
