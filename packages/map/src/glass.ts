import { createPanes, type Edges, type Pane } from './panes.ts';

/** Everything that the drawing has to know about the glass over the table. */
export type Glass = {
  /** Middle and half the size of each pane. */
  shape: Float32Array;
  /** How round it is, how much of it is there, how full its corners are, and how strongly it blurs. */
  kind: Float32Array;
  count: number;
  /** The light under a hand: where, and how much of it. */
  hand: [x: number, y: number, much: number];
  /** Where somebody pressed, how many seconds ago, and how strong the wave still is. */
  waves: Float32Array;
  /** Nearly solid, for whoever does not want to look through it. */
  solid: number;
};

/** Seconds that a wave can be seen. */
const WAVE = 0.95;

/** The glass over the table: panes that flow, a light that follows the hand, and a wave wherever it presses. */
export function createGlass() {
  const panes = createPanes();
  const waves = new Float32Array(8);
  let hand: [number, number, number] = [0, 0, 0];
  let aim: [number, number] | null = null;
  let pressed: { x: number; y: number; age: number }[] = [];
  let solid = 0;

  return {
    set: panes.set,
    away: (): Map<string, Edges> => panes.away(),
    /** A hand moves over the page, or has left it. */
    point(x: number, y: number) {
      // The light comes on where the hand is, instead of flying there from where it was last.
      if (!aim && hand[2] < 0.05) hand = [x, y, hand[2]];
      aim = [x, y];
    },
    leave() {
      aim = null;
    },
    press(x: number, y: number) {
      pressed = [{ x, y, age: 0 }, ...pressed].slice(0, 2);
    },
    solid(on: boolean) {
      solid = on ? 0.94 : 0;
    },
    /** Lets time pass, or shows how it ends when `dt` is null. False once everything rests. */
    step(dt: number | null): boolean {
      if (dt === null) {
        panes.settle();
        pressed = [];
        hand = [...(aim ?? [0, 0]), aim ? 1 : 0] as [number, number, number];
        return false;
      }
      const flows = panes.step(dt);
      for (const wave of pressed) wave.age += dt;
      pressed = pressed.filter(({ age }) => age < WAVE);
      const [x, y] = aim ?? hand;
      const [quick, much] = [1 - Math.exp(-dt * 20), 1 - Math.exp(-dt * 7)];
      const wish = aim ? 1 : 0;
      const far = Math.hypot(x - hand[0], y - hand[1]) + Math.abs(wish - hand[2]) * 60;
      hand = [
        hand[0] + (x - hand[0]) * quick,
        hand[1] + (y - hand[1]) * quick,
        hand[2] + (wish - hand[2]) * much,
      ];
      return flows || pressed.length > 0 || far > 0.6;
    },
    now(): Glass {
      waves.fill(0);
      for (const [n, { x, y, age }] of pressed.entries())
        waves.set([x, y, age, 0.62 * (1 - age / WAVE) ** 2], n * 4);
      return { ...panes.pack(), hand, waves, solid };
    },
  };
}
