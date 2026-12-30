import type { Ball } from '../ball.ts';
import { clamp, dot, type V3 } from '../vec.ts';
import { drawBall, type Paints } from './ball.ts';

type Sprite = {
  canvas: HTMLCanvasElement;
  key: string;
  front: V3;
  side: V3;
  r: number;
  /** How many pictures it has been waiting. */
  age: number;
  /** Below 1 it was drawn coarser than the screen, because it was moving. */
  fine: number;
};

/** Milliseconds for balls in one picture. */
const TIME = 6;
/** A ball in motion may be this much coarser. */
const COARSE = 0.42;

/**
 * Keeps a picture of every ball and draws those anew that have turned or grown the most. While they move they are only as
 * fine as there is time for, and get sharp once they lie still. `exact` draws all of them, always as fine as can be.
 */
export function createSprites(exact: boolean) {
  const sprites = new Map<string, Sprite>();
  /** What one point has cost lately, in milliseconds. */
  let cost = 6e-5;

  const draw = (ball: Ball, scale: number, fine: number, key: string, paints: Paints) => {
    const side = Math.max(4, Math.ceil(ball.r * scale * fine * 1.04) * 2);
    const canvas = sprites.get(ball.owner)?.canvas ?? document.createElement('canvas');
    if (canvas.width !== side) canvas.width = canvas.height = side;
    const picture = new ImageData(side, side);
    const began = performance.now();
    drawBall(picture, ball, side / 2 / ball.r / 1.04, paints);
    (canvas.getContext('2d') as CanvasRenderingContext2D).putImageData(picture, 0, 0);
    const took = performance.now() - began;
    if (side > 40) cost += (took / (side * side) - cost) * 0.2;
    const { axes, r } = ball;
    sprites.set(ball.owner, { canvas, key, front: axes[2], side: axes[0], r, age: 0, fine });
    return took;
  };

  return {
    /** Says if some of them still are behind. */
    draw(
      balls: Ball[],
      scaleOf: (ball: Ball) => number,
      paints: (ball: Ball) => Paints,
      look: string,
    ): boolean {
      const all = balls.map((ball) => {
        const scale = scaleOf(ball);
        const old = sprites.get(ball.owner);
        const key = `${look} ${ball.dye} ${paints(ball).leaking}`;
        let off = 1e6;
        if (old?.key === key)
          off =
            (2 - dot(old.front, ball.axes[2]) - dot(old.side, ball.axes[0])) * 40 +
            Math.abs(old.r - ball.r) * 8 +
            Math.abs(old.canvas.width / old.fine / (ball.r * scale * 2.08) - 1) * 2;
        return { ball, scale, key, off: off > 0.02 ? off * (1 + (old?.age ?? 0)) : 0, old };
      });
      const late = all.filter(({ off }) => off).sort((a, b) => b.off - a.off);
      let left = TIME;
      let behind = false;
      for (const { ball, scale, key, off, old } of late) {
        if (left <= 0 && off < 1e6 && old && !exact) {
          old.age++;
          behind = true;
          continue;
        }
        const points = (ball.r * scale * 2.08) ** 2;
        const fine = exact ? 1 : clamp(Math.sqrt(Math.max(left, 1) / (points * cost)), COARSE, 1);
        left -= draw(ball, scale, fine, key, paints(ball));
        if (fine < 1) behind = true;
      }
      if (late.length) return behind;
      const coarse = all.filter(({ old }) => (old?.fine ?? 1) < 1);
      const [next] = coarse;
      if (next) draw(next.ball, next.scale, 1, next.key, paints(next.ball));
      return coarse.length > 1;
    },
    get: (ball: Ball) => sprites.get(ball.owner)?.canvas,
    clear: () => sprites.clear(),
  };
}
