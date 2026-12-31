import type { Ball } from '../ball.ts';
import type { Ring } from '../drape.ts';
import type { Paints } from '../skin.ts';
import { type Axes, dot } from '../vec.ts';
import { drawBall } from './ball.ts';

type Sprite = {
  canvas: HTMLCanvasElement;
  key: string;
  axes: Axes;
  r: number;
  /** Points on the screen for one step on the table. */
  scale: number;
  /** How many pictures it has been waiting. */
  age: number;
  /** Below 1 it was drawn coarser than the screen, because it was moving. */
  fine: number;
  /** What one point of it costs, in milliseconds. */
  cost: number;
  /** How a finger lay on it. */
  felt: number;
};
/** A ball that lies still and gets sharp, some rows at a time. */
type Job = { ball: Ball; key: string; axes: Axes; r: number; picture: ImageData; row: number };

/** How much coarser a ball in motion may be. In steps, because every other size needs a canvas of its own. */
const STEPS = [1, 0.84, 0.7, 0.58, 0.48, 0.4];
/** Before anything has been measured: what a slow computer needs that does this for the first time. */
const FIRST = 2e-4;
/** A little room for the smooth edge. */
const EDGE = 1.04;

/** Another number for each place and depth of a finger. */
const feltBy = ({ parted, sunk, tip: [x, y] }: Ball) =>
  parted + sunk > 0.01 ? (parted + sunk) * (1 + x * 0.37 + y * 0.61) : 0;
const sideOf = ({ r }: Ball, scale: number) => Math.max(4, Math.ceil(r * scale * EDGE) * 2);
/** A ball that grows would need a new picture each time. It gets one with room, and one that fits once it lies still. */
const roomy = (side: number) => Math.ceil(side / 24) * 24;

/**
 * Keeps a picture of every ball and draws those anew that have turned or grown the most. While they move they are only as
 * fine as there is time for, and get sharp once they lie still. `exact` draws all of them, always as fine as can be.
 */
export function createSprites(exact: boolean) {
  const sprites = new Map<string, Sprite>();
  let job: Job | null = null;
  /** The winding that the loose end of the big ball goes on in. */
  let top: Ring | null = null;
  const ringOf = (ball: Ball) => (ball.self ? top : null);
  /** What balls are worked out on, one for each size and shared by all: to throw them away again takes longer than to draw. */
  const papers = new Map<number, ImageData>();
  const paperOf = (side: number) => {
    if (papers.size > 40) papers.clear();
    const paper = papers.get(side) ?? new ImageData(side, side);
    papers.set(side, paper);
    return paper;
  };

  type Look = Pick<Sprite, 'key' | 'scale' | 'fine' | 'cost'>;
  const put = (ball: Ball, picture: ImageData, look: Look) => {
    const canvas = sprites.get(ball.owner)?.canvas ?? document.createElement('canvas');
    const { width } = picture;
    if (canvas.width !== width) canvas.width = canvas.height = width;
    (canvas.getContext('2d') as CanvasRenderingContext2D).putImageData(picture, 0, 0);
    sprites.set(ball.owner, { ...look, canvas, axes: ball.axes, r: ball.r, felt: feltBy(ball), age: 0 });
  };
  /** Draws a ball at once. Says how long that took. */
  const draw = (ball: Ball, scale: number, fine: number, key: string, paints: Paints) => {
    const old = sprites.get(ball.owner);
    const fits = sideOf(ball, scale * fine);
    const side = exact ? fits : roomy(fits);
    const picture = paperOf(side);
    const began = performance.now();
    drawBall(picture, ball, side / 2 / ball.r / EDGE, paints, ringOf(ball));
    const took = performance.now() - began;
    const was = old?.cost ?? FIRST;
    const cost = was + (took / (side * side) - was) * 0.3;
    put(ball, picture, { key, scale, cost, fine: side === fits ? fine : Math.min(fine, 0.99) });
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
    drawBall(job.picture, ball, side / 2 / r / EDGE, paints, ringOf(ball), job.row, next);
    job.row = next;
    if (next < side) return;
    put(ball, job.picture, { key, scale, cost, fine: 1 });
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
      ring: Ring | null,
    ): boolean {
      top = ring;
      const all = balls.map((ball) => {
        const scale = scaleOf(ball);
        const old = sprites.get(ball.owner);
        const key = `${look} ${ball.dye} ${paints(ball).leaking} ${Math.round(ball.plain * 12)} ${ball.self && ring !== null}`;
        let off = 1e6;
        if (old?.key === key)
          off =
            (2 - dot(old.axes[2], ball.axes[2]) - dot(old.axes[0], ball.axes[0])) * 40 +
            Math.abs(old.r - ball.r) * 8 +
            Math.abs(old.scale / scale - 1) * 2 +
            Math.abs(old.felt - feltBy(ball)) * 6;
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
        behind ||= !exact;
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
