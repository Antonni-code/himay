import type { Bundle } from './types.ts';

/** How the bow of a cord goes back, and how its end gets to its place. It is heavy and soft: it hardly ever goes past that. */
const FIRM = 170;
const CALMS = 21;
const MOVES = 42;
const DRAG = 0.85;
/** How soon it follows something that draws it. */
const FOLLOWS = 11;
/** A hand holds an end firmly. */
const HOLDS = 420;

/** Everything of a cord that moves by itself. */
export type Swing = {
  /** Where the middle of its drops is by now, how long the end is that is curled up, and how quickly all that changes. */
  x: number;
  y: number;
  length: number;
  goes: [x: number, y: number, length: number];
  pitch: number;
  /** How far its stem is bent to the side and how quickly that changes, and which part of it is bent most, from 0 to 1. */
  shake: number;
  swing: number;
  peak: number;
  /** What a hand does to it: how far it has pulled the end away, or bent the stem. */
  held: readonly [number, number] | null;
  bow: number | null;
  /** 1 when a hand has just let go. Then it goes back sooner. */
  loose: number;
  /** What a pointer near it does: how far it wants the stem to bend, and the end to come, and how far that has come by now. */
  lean: number;
  draws: readonly [number, number];
  came: [x: number, y: number];
};
export const swinging = (x: number, y: number, length: number, pitch: number): Swing => ({
  ...{ x, y, length, pitch, goes: [0, 0, 0], shake: 0, swing: 0 },
  ...{ peak: 0.5, held: null, bow: null, loose: 0, lean: 0, draws: [0, 0], came: [0, 0] },
});

/** Moves a cord on towards its place in the layout. True while it is on its way. */
export function swing(cord: Swing, { x, y, curl }: Bundle, seconds: number): boolean {
  const { goes, held, bow } = cord;
  const goal = [x + (held?.[0] ?? 0), y + (held?.[1] ?? 0), curl.length] as const;
  const now = [cord.x, cord.y, cord.length] as [number, number, number];
  const steps = Math.ceil(seconds / 0.01);
  const h = seconds / steps;
  for (let n = 0; n < steps; n++) {
    const firm = held ? HOLDS : MOVES * (1 + 3.4 * cord.loose);
    const drag = 2 * Math.sqrt(firm) * DRAG;
    for (const i of [0, 1, 2] as const) {
      goes[i] += (firm * (goal[i] - now[i]) - drag * goes[i]) * h;
      now[i] += goes[i] * h;
    }
    cord.loose *= Math.exp(-h * 1.5);
    if (bow !== null) {
      cord.shake += (bow - cord.shake) * Math.min(1, h * 40);
      cord.swing = 0;
      continue;
    }
    cord.swing -= (FIRM * (cord.shake - cord.lean) + CALMS * cord.swing) * h;
    cord.shake += cord.swing * h;
  }
  [cord.x, cord.y, cord.length] = now;
  cord.pitch += (curl.pitch - cord.pitch) * (1 - Math.exp(-seconds * 6));
  const bends = bow !== null || Math.abs(cord.shake - cord.lean) + Math.abs(cord.swing) * 0.05 > 0.12;
  if (!bends) [cord.shake, cord.swing] = [cord.lean, 0];
  const [dx, dy] = [cord.draws[0] - cord.came[0], cord.draws[1] - cord.came[1]];
  const comes = Math.abs(dx) + Math.abs(dy) > 0.1;
  const near = comes ? 1 - Math.exp(-seconds * FOLLOWS) : 1;
  cord.came = [cord.came[0] + dx * near, cord.came[1] + dy * near];
  const far = Math.abs(goal[0] - now[0]) + Math.abs(goal[1] - now[1]) + Math.abs(goal[2] - now[2]);
  if (far + Math.hypot(...goes) * 0.1 <= 0.4 && !held) cord.loose = 0;
  return far + Math.hypot(...goes) * 0.1 > 0.4 || bends || comes || held !== null;
}
