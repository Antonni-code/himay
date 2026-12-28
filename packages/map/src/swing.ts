import type { Bundle } from './types.ts';

/** How the bow of a cord springs back, and how its end gets to its place. */
const FIRM = 480;
const CALMS = 8;
const MOVES = 42;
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
  /** Which time round the yarn it leaves, when that goes round several times. Below 0 until the yarn lies there. */
  pass: number;
  /** How far its stem is bent to the side and how quickly that changes, and which part of it is bent most, from 0 to 1. */
  shake: number;
  swing: number;
  peak: number;
  /** What a hand does to it: how far it has pulled the end away, or bent the stem. */
  held: readonly [number, number] | null;
  bow: number | null;
  /** 1 when a hand has just let go or passed by. Then it swings for a while before it lies still. */
  loose: number;
};
export const swinging = (x: number, y: number, length: number, pitch: number): Swing => ({
  ...{ x, y, length, pitch, goes: [0, 0, 0], pass: -1, shake: 0, swing: 0 },
  ...{ peak: 0.5, held: null, bow: null, loose: 0 },
});

/** Moves a cord on towards its place in the layout. True while it is on its way. */
export function swing(cord: Swing, { x, y, curl }: Bundle, pass: number, seconds: number): boolean {
  const { goes, held, bow } = cord;
  const goal = [x + (held?.[0] ?? 0), y + (held?.[1] ?? 0), curl.length] as const;
  const now = [cord.x, cord.y, cord.length] as [number, number, number];
  const steps = Math.ceil(seconds / 0.01);
  const h = seconds / steps;
  for (let n = 0; n < steps; n++) {
    const firm = held ? HOLDS : MOVES * (1 + 3.4 * cord.loose);
    const drag = 2 * Math.sqrt(firm) * (1 - 0.8 * cord.loose);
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
    cord.swing -= (FIRM * cord.shake + CALMS * cord.swing) * h;
    cord.shake += cord.swing * h;
  }
  [cord.x, cord.y, cord.length] = now;
  cord.pitch += (curl.pitch - cord.pitch) * (1 - Math.exp(-seconds * 6));
  cord.pass += (pass - cord.pass) * (1 - Math.exp(-seconds * 13));
  if (Math.abs(pass - cord.pass) < 0.004) cord.pass = pass;
  if (bow === null && Math.abs(cord.shake) + Math.abs(cord.swing) * 0.05 < 0.12)
    [cord.shake, cord.swing] = [0, 0];
  const far = Math.abs(goal[0] - now[0]) + Math.abs(goal[1] - now[1]) + Math.abs(goal[2] - now[2]);
  if (far + Math.hypot(...goes) * 0.1 <= 0.4 && !held) cord.loose = 0;
  return far + Math.hypot(...goes) * 0.1 > 0.4 || cord.shake !== 0 || cord.pass !== pass || held !== null;
}
