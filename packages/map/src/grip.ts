import type { Ball } from './ball.ts';
import { ballUnder, type Pin, pinAt } from './pins.ts';
import { follow, type Hand, type Held } from './push.ts';
import type { Show } from './show.ts';
import type { Found } from './state.ts';

/** How high above the table a hand is when it passes. */
const HIGH = 2.4;

/** The hand on the table: what is under it, and what it presses, rolls or takes along. */
export function createGrip({ table, view }: Show) {
  let pointer: { x: number; y: number } | null = null;
  let hand: Hand | null = null;
  let held: Held | null = null;
  /** The ball that a press is on, before it is known whether it will be pulled or opened. */
  let pressed: Ball | null = null;
  let over: { pin: Pin | null; ball: Ball | null } = { pin: null, ball: null };
  let pins: Pin[] = [];
  const eye = () => view()?.eye ?? null;
  const ballAt = (x: number, y: number) => {
    const from = eye();
    return from && ballUnder(table.balls(), from, x, y);
  };
  const pinNear = (x: number, y: number, reach: number) => {
    const from = eye();
    return from && pinAt(pins, from, x, y, reach);
  };

  return {
    hand: () => hand,
    held: () => held,
    over: () => over,
    pressing: () => pressed !== null,
    /** What there is to find, once it has been drawn. */
    offer(next: Pin[]) {
      pins = next;
    },
    /** Once for each picture, because what lies under a hand moves too. */
    step(dt: number, whole: boolean) {
      const from = eye();
      const to = pointer && from?.hit(pointer.x, pointer.y, HIGH);
      hand = to ? follow(hand, to[0], to[1], dt) : null;
      over = { pin: null, ball: null };
      if (!pointer || held) return;
      if (!whole) over.pin = pinNear(pointer.x, pointer.y, 6);
      over.ball = ballAt(pointer.x, pointer.y);
    },
    /** What is under a point, with more room for a finger than for a mouse. */
    near(x: number, y: number, reach: number): Found {
      const pin = pinNear(x, y, reach);
      if (pin) return { file: pin.mark.id };
      const ball = ballAt(x, y);
      return ball && { owner: ball.owner };
    },
    /** True where a finger would take a ball instead of moving the page. */
    grabs: (x: number, y: number) => ballAt(x, y) !== null,
    /** The pointer goes over the table. A whole ball rolls along under it. */
    point(x: number, y: number, whole: boolean) {
      const old = pointer;
      pointer = { x, y };
      const size = eye()?.see([0, 0, 5])[2] ?? 1;
      const under = old && !pressed && whole && ballAt(x, y);
      if (old && under)
        table.roll(((x - old.x) / size / under.r) * 2.2, (-(y - old.y) / size / under.r) * 2.2);
    },
    leave() {
      [pointer, hand] = [null, null];
    },
    press(x: number, y: number) {
      pointer = { x, y };
      pressed = ballAt(x, y);
    },
    /** A hand that has pressed goes on: it takes the ball along, or turns the one that lies in front. */
    drag(dx: number, dy: number, x: number, y: number, whole: boolean) {
      pointer = { x, y };
      const from = eye();
      if (!pressed || !from) return;
      if (whole || pressed === table.open()?.ball) {
        const size = from.see([pressed.x, pressed.y, pressed.r])[2] * pressed.r;
        table.roll((dx / size) * 5, (-dy / size) * 5);
      } else if (!held) {
        const [hx, hy] = from.hit(x, y, HIGH);
        held = { ball: pressed, dx: hx - pressed.x, dy: hy - pressed.y };
      }
    },
    letGo() {
      [held, pressed] = [null, null];
    },
  };
}
export type Grip = ReturnType<typeof createGrip>;
