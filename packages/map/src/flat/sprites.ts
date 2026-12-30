import type { Ball } from '../ball.ts';
import { type Axes, dot } from '../vec.ts';
import { drawBall, type Paints } from './ball.ts';

type Sprite = {
  canvas: HTMLCanvasElement;
  picture: ImageData;
  key: string;
  axes: Axes;
  r: number;
  /** How many pictures it has been waiting. */
  age: number;
  /** Below 1 it was drawn coarser than the screen, because it was moving. */
  fine: number;
  /** What one point of it costs, in milliseconds. */
  cost: number;
};
/** A ball that lies still and gets sharp, some rows at a time. */
type Job = { ball: Ball; key: string; axes: Axes; r: number; picture: ImageData; row: number };

/** How much coarser a ball in motion may be. In steps, because every other size needs a canvas of its own. */
const STEPS = [1, 0.84, 0.7, 0.58, 0.48, 0.4];
/** Before anything has been measured: what a slow computer needs that does this for the first time. */
const FIRST = 2e-4;
/** A little room for the smooth edge. */
const EDGE = 1.04;

const sideOf = ({ r }: Ball, scale: number) => Math.max(4, Math.ceil(r * scale * EDGE) * 2);

/**
 * Keeps a picture of every ball and draws those anew that have turned or grown the most. While they move they are only as
 * fine as there is time for, and get sharp once they lie still. `exact` draws all of them, always as fine as can be.
 */
export function createSprites(exact: boolean) {
  const sprites = new Map<string, Sprite>();
  let job: Job | null = null;

  const put = (ball: Ball, picture: ImageData, key: string, fine: number, cost: number) => {
    const canvas = sprites.get(ball.owner)?.canvas ?? document.createElement('canvas');
    const { width } = picture;
    if (canvas.width !== width) canvas.width = canvas.height = width;
    (canvas.getContext('2d') as CanvasRenderingContext2D).putImageData(picture, 0, 0);
    sprites.set(ball.owner, { canvas, picture, key, axes: ball.axes, r: ball.r, age: 0, fine, cost });
  };
  /** Draws a ball at once. Says how long that took. */
  const draw = (ball: Ball, scale: number, fine: number, key: string, paints: Paints) => {
    const old = sprites.get(ball.owner);
    const side = sideOf(ball, scale * fine);
    const picture = old?.picture.width === side ? old.picture : new ImageData(side, side);
    const began = performance.now();
    drawBall(picture, ball, side / 2 / ball.r / EDGE, paints);
    const took = performance.now() - began;
    const cost = old?.cost ?? FIRST;
    put(ball, picture, key, fine, cost + (took / (side * side) - cost) * 0.3);
    return took;
  };
  /** Goes on with a ball that lies still, for as long as there is time. */
  const sharpen = (ball: Ball, scale: number, key: string, paints: Paints, time: number) => {
    const { axes, r } = ball;
    const side = sideOf(ball, scale);
    if (
      job?.ball !== ball ||
      job.key !== key ||
      job.axes !== axes ||
      job.r !== r ||
      job.picture.width !== side
    )
      job = { ball, key, axes, r, picture: new ImageData(side, side), row: 0 };
    const cost = sprites.get(ball.owner)?.cost ?? FIRST;
    const next = job.row + Math.max(6, Math.floor(time / (cost * side)));
    drawBall(job.picture, ball, side / 2 / r / EDGE, paints, job.row, next);
    job.row = next;
    if (next < side) return;
    put(ball, job.picture, key, 1, cost);
    job = null;
  };

  return {
    /** Takes about `time` milliseconds. Says if some of them still are behind. */
    draw(
      balls: Ball[],
      scaleOf: (ball: Ball) => number,
      paints: (ball: Ball) => Paints,
      look: string,
      time: number,
    ): boolean {
      const all = balls.map((ball) => {
        const scale = scaleOf(ball);
        const old = sprites.get(ball.owner);
        const key = `${look} ${ball.dye} ${paints(ball).leaking}`;
        let off = 1e6;
        if (old?.key === key)
          off =
            (2 - dot(old.axes[2], ball.axes[2]) - dot(old.axes[0], ball.axes[0])) * 40 +
            Math.abs(old.r - ball.r) * 8 +
            Math.abs(old.canvas.width / sideOf(ball, scale * old.fine) - 1) * 2;
        return { ball, scale, key, off: off > 0.02 ? off * (1 + (old?.age ?? 0)) : 0, old };
      });
      const late = all.filter(({ off }) => off).sort((a, b) => b.off - a.off);
      let left = time;
      let behind = false;
      for (const { ball, scale, key, old } of late) {
        const needs = sideOf(ball, scale) ** 2 * (old?.cost ?? FIRST);
        const could = exact ? 1 : Math.sqrt(Math.max(left, 0) / needs);
        if (could < 0.4 && left < time && old?.key === key) {
          old.age++;
          behind = true;
          continue;
        }
        const fine = STEPS.find((step) => step <= could) ?? 0.4;
        left -= draw(ball, scale, fine, key, paints(ball));
        if (fine < 1) behind = true;
      }
      if (late.length) return behind;
      const [next] = all.filter(({ old }) => (old?.fine ?? 1) < 1);
      if (next) sharpen(next.ball, next.scale, next.key, paints(next.ball), time);
      return next !== undefined;
    },
    get: (ball: Ball) => sprites.get(ball.owner)?.canvas,
    clear: () => sprites.clear(),
  };
}
