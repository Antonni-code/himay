import type { Ball } from '../ball.ts';
import type { Tones } from '../dress.ts';
import type { Scene } from '../scene.ts';
import { lit, mix, shade } from './tone.ts';
import { weave } from './weave.ts';

/** Milliseconds that the ball may take once it lies still: only one picture is drawn then. */
const STILL = 120;
/** Pictures to wait for that. It may only have stopped for a moment. */
const WAIT = 8;
/** With less time than this it is drawn for every other picture only. */
const HURRY = 2.5;
/** Pixels of its radius in a film, which must come out the same on every computer. */
const FILMED = 320;
type Kept = {
  canvas: HTMLCanvasElement;
  image: ImageData | null;
  key: string;
  same: number;
  skipped: boolean;
  r: number;
  dear: number;
};
const kept = new WeakMap<Ball, Kept>();

/**
 * The ball of yarn for browsers without a graphics card. While it turns it is only as fine as this computer can draw in
 * `patience` milliseconds. Once it lies still it gets as fine as the screen. A film has no such limit: null.
 * True while it still has to get finer.
 */
export function drawBall(
  g: CanvasRenderingContext2D,
  scene: Scene,
  tones: Tones,
  { rest, quiet, patience }: { rest: number; quiet: number; patience: number | null },
): boolean {
  const { x, y, r } = scene.core();
  if (r < 1) return false;
  // Its shadow on the table.
  const fall = g.createRadialGradient(
    x + r * 0.2,
    y + r * 0.42,
    r * 0.4,
    x + r * 0.2,
    y + r * 0.42,
    r * 1.32,
  );
  fall.addColorStop(0, shade(tones.dark ? 0.6 : 0.34));
  fall.addColorStop(1, shade(0));
  g.fillStyle = fall;
  g.fillRect(x - r * 1.2, y - r, r * 2.8, r * 2.8);

  const { ball } = scene;
  const old = kept.get(ball) ?? {
    canvas: document.createElement('canvas'),
    image: null,
    key: '',
    same: 0,
    skipped: false,
    r: 0,
    dear: 1e-4,
  };
  const touch = scene.touch.now();
  const accent = mix(tones.yarn, tones.accent, rest);
  const { pole, u } = ball.layers()[0] as { pole: readonly number[]; u: readonly number[] };
  const key = [
    ...pole,
    ...u,
    ball.front().part,
    ball.wide(),
    touch.x,
    touch.y,
    touch.much,
    ...accent,
    ...tones.yarn,
  ]
    .map((value) => value.toFixed(4))
    .join();
  const finest = r * g.getTransform().a;
  // In steps, so that the picture can keep its memory while the time it takes goes up and down a little.
  const within = (time: number) => Math.max(24, Math.floor(Math.sqrt(time / old.dear / 4) / 12) * 12);
  const skips = patience !== null && patience < HURRY && old.r > 0 && old.same === 0 && !old.skipped;
  const same = skips || key !== old.key ? 0 : old.same + 1;
  const most = patience === null ? FILMED : within(same >= WAIT ? STILL : patience);
  const goal = Math.ceil(Math.min(finest, most));
  // A picture that is fine enough stays.
  const draws = !skips && (!same || goal > old.r * 1.15);
  if (draws) {
    const side = goal * 2 + 2;
    const began = performance.now();
    if (old.canvas.width !== side || !old.image) {
      old.canvas.width = old.canvas.height = side;
      old.image = new ImageData(side, side);
    }
    weave(old.image.data, side, goal, { ball, yarn: tones.yarn, accent, dark: tones.dark, touch });
    old.canvas.getContext('2d')?.putImageData(old.image, 0, 0);
    const dear = (performance.now() - began) / (goal * goal * 4);
    // One picture that took long may have been an accident of the moment, but the next one had better be quick. At rest
    // there is time to measure: then the last picture counts.
    const learned = same ? dear : Math.max(dear, old.dear + (dear - old.dear) * 0.1);
    kept.set(ball, { ...old, key, r: goal, dear: learned });
  }
  const now = kept.get(ball) ?? old;
  now.same = same;
  now.skipped = skips;
  const half = r * (1 + 1 / now.r);
  g.drawImage(old.canvas, x - half, y - half, half * 2, half * 2);
  const coarse = patience !== null && now.r < finest && (same < WAIT || draws);
  if (!quiet) return coarse;
  g.globalAlpha = quiet;
  g.fillStyle = lit(tones.paper, 1);
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
  g.globalAlpha = 1;
  return coarse;
}
