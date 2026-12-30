import type { Tones } from '../dress.ts';
import type { Scene } from '../scene.ts';
import { alone } from './alone.ts';
import type { Crew } from './crew.ts';
import { lit, mix, shade } from './tone.ts';
import { type Weave, wound } from './weave.ts';

/** `key` says when two pictures are the same, `finest` is the radius in pixels of the screen. */
export type Wanted = { key: string; finest: number; look: Weave };
/** It lies at the upper left of its canvas. `r` is the radius in its own pixels. It is coarse while a finer one is still to come. */
export type Picture = { canvas: HTMLCanvasElement; r: number; coarse: boolean };

type Way = {
  rest: number;
  quiet: number;
  /** Milliseconds that this thread may take for it. A film takes its time: null. */
  patience: number | null;
  crew: Crew | null;
};

/** The ball of yarn for browsers without a graphics card, and its shadow on the table. True while it still has to get finer. */
export function drawBall(g: CanvasRenderingContext2D, scene: Scene, tones: Tones, way: Way): boolean {
  const { x, y, r } = scene.core();
  const { rest, quiet, patience, crew } = way;
  if (r < 1) return false;
  const [left, top] = [x + r * 0.2, y + r * 0.42];
  const fall = g.createRadialGradient(left, top, r * 0.4, left, top, r * 1.32);
  fall.addColorStop(0, shade(tones.dark ? 0.6 : 0.34));
  fall.addColorStop(1, shade(0));
  g.fillStyle = fall;
  g.fillRect(x - r * 1.2, y - r, r * 2.8, r * 2.8);

  const touch = scene.touch.now();
  const { yarn, dark } = tones;
  const ball = wound(scene.ball);
  const look: Weave = { ball, yarn, accent: mix(yarn, tones.accent, rest), dark, touch };
  const { pole, u } = ball.layers[0] as { pole: readonly number[]; u: readonly number[] };
  const key = [...pole, ...u, ball.part, ball.wide, touch.x, touch.y, touch.much, ...look.accent, ...yarn]
    .map((value) => value.toFixed(4))
    .join();
  const wanted: Wanted = { key, finest: r * g.getTransform().a, look };
  const picture = crew?.picture(wanted, (patience ?? 0) * 6) ?? alone(scene.ball, wanted, patience);
  const half = r * (1 + 1 / picture.r);
  const side = picture.r * 2 + 2;
  g.drawImage(picture.canvas, 0, 0, side, side, x - half, y - half, half * 2, half * 2);
  if (quiet) {
    g.globalAlpha = quiet;
    g.fillStyle = lit(tones.paper, 1);
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 1;
  }
  return picture.coarse;
}
