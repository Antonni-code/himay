import type { Ball } from '../ball.ts';
import type { Rgb } from '../types.ts';
import { dot, outward, TAU, type V3 } from '../vec.ts';
import { goneAt, STEP, shown, YARN } from '../wind.ts';

export const css = ([r, g, b]: Rgb, by = 1) =>
  `rgb(${[r, g, b].map((v) => Math.round(255 * Math.min(1, v * by) ** (1 / 2.2))).join(' ')})`;

type Sprite = { canvas: HTMLCanvasElement; key: string; front: V3; side: V3; r: number; age: number };
export type Paints = { own: Rgb; dyes: Rgb[]; red: Rgb; leaking: number };

type Line = (colour: string, width: number, out: number, dash: number[], shift: number) => void;
/** Three plies twisted round each other: short strokes side by side, each a little further along than the last. */
export function plies(line: Line, dye: Rgb, light: number, thick: number, at: number): void {
  const [steps, long] = [thick > 9 ? 5 : 3, thick * 1.1];
  const wide = 0.86 / steps;
  for (let k = 0; k < steps; k++) {
    const out = (k + 0.5) * wide - 0.43;
    const shift = at + out * thick * 1.25;
    line(css(dye, 0.38 * light), thick * wide * 1.15, out, [thick * 0.17, long - thick * 0.17], shift);
    // Every ply catches the lamp in its middle.
    if (thick > 5 && Math.abs(out) < 0.3)
      line(
        css(dye, 1.4 * light),
        thick * wide,
        out,
        [thick * 0.42, long - thick * 0.42],
        shift - thick * 0.42,
      );
  }
}

/** Draws every round of yarn that can be seen as part of an ellipse, the inner ones first. */
export function drawBall(g: CanvasRenderingContext2D, ball: Ball, scale: number, paints: Paints): void {
  const { winding, axes, r } = ball;
  const { rounds, threads, most } = winding;
  const gone = goneAt(winding, r);
  const [from, many] = shown(winding, r, gone);
  const thick = 2 * YARN * scale;
  g.lineCap = 'butt';
  // Rounds end at the edge of what is seen, and the ends themselves are never seen.
  g.save();
  g.beginPath();
  g.arc(0, 0, r * scale * 0.985, 0, TAU);
  g.clip();
  for (let n = from + many - 1; n >= Math.max(from, Math.floor(gone)); n--) {
    const get = (k: number) => rounds[n * 8 + k] as number;
    const band = Math.floor(n / threads);
    const size = most - YARN - band * STEP;
    const off = get(3) * size + (n - band * threads - (threads - 1) / 2) * YARN * 2.02;
    if (Math.abs(off) > size * 0.97) continue;
    const pole = outward(axes, [get(0), get(1), get(2)]);
    const [flat, wide] = [Math.hypot(pole[0], pole[1]) || 1e-4, Math.sqrt(size * size - off * off)];
    const turned = Math.atan2(-pole[0] / flat, -pole[1] / flat);
    const edge = (off * pole[2]) / (wide * flat);
    if (edge <= -1) continue;
    const a = Math.asin(Math.min(1, Math.abs(edge)) * Math.sign(edge));
    const [start, end] = pole[2] >= 0 ? [Math.PI - a, TAU + a] : [-a, Math.PI + a];
    const depth = Math.max(0.42, 1 - ((n - gone) / many) * 0.58);
    const red =
      get(4) < 0 && get(6) > 0 && (paints.leaking === 1 || (paints.leaking > 0 && n % threads === 2));
    const dye = get(4) < 0 ? (red ? paints.red : paints.own) : (paints.dyes[get(4)] as Rgb);
    // `out` is how far beside the middle of the yarn a stroke runs, as a part of its thickness.
    const line = (colour: string, width: number, out = 0, dash: number[] = [], shift = 0) => {
      const long = Math.max(0.1, wide * scale + out * thick);
      g.beginPath();
      g.ellipse(
        pole[0] * off * scale,
        -pole[1] * off * scale,
        long,
        long * Math.abs(pole[2]),
        turned,
        start,
        end,
      );
      g.strokeStyle = colour;
      g.lineWidth = width;
      g.setLineDash(dash);
      g.lineDashOffset = shift;
      g.stroke();
    };
    const light = depth * get(5);
    line(css(dye, 0.24 * light), thick);
    line(css(dye, light), thick * 0.86);
    if (thick > 3) plies((...given) => line(...given), dye, light, thick, n * 7);
  }
  g.restore();
}

/** The lamp is at the upper left. */
function light(g: CanvasRenderingContext2D, r: number) {
  const shade = g.createRadialGradient(-r * 0.4, -r * 0.45, r * 0.2, -r * 0.12, -r * 0.14, r * 1.2);
  shade.addColorStop(0, 'rgb(255 250 235 / 20%)');
  shade.addColorStop(0.4, 'rgb(255 250 235 / 0%)');
  shade.addColorStop(0.55, 'rgb(10 8 40 / 6%)');
  shade.addColorStop(1, 'rgb(10 8 40 / 78%)');
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = shade;
  g.fillRect(-r * 1.1, -r * 1.1, r * 2.2, r * 2.2);
  g.globalCompositeOperation = 'source-over';
}

/** Keeps a picture of every ball, and draws only those anew that have turned or grown the most. */
export function createSprites() {
  const sprites = new Map<string, Sprite>();
  return {
    /** Says if some of them still are behind. */
    draw(
      balls: Ball[],
      scaleOf: (ball: Ball) => number,
      paints: (ball: Ball) => Paints,
      look: string,
    ): boolean {
      const late = balls.map((ball) => {
        const scale = scaleOf(ball);
        const old = sprites.get(ball.owner);
        const key = `${look} ${Math.round(scale * 20)} ${ball.dye} ${paints(ball).leaking}`;
        const off =
          old?.key === key
            ? (2 - dot(old.front, ball.axes[2]) - dot(old.side, ball.axes[0])) * 40 +
              Math.abs(old.r - ball.r) * 8
            : 1e6;
        return { ball, scale, key, off: off > 0.004 ? off * (1 + (old?.age ?? 0)) : 0 };
      });
      late.sort((a, b) => b.off - a.off);
      let work = 0;
      let behind = false;
      for (const { ball, scale, key, off } of late) {
        if (!off) continue;
        if (work > 1 && off < 1e6) {
          const old = sprites.get(ball.owner);
          if (old) old.age++;
          behind = true;
          continue;
        }
        work += ball.r > 5 ? 2 : 1;
        const side = Math.ceil(ball.r * scale * 1.04) * 2;
        const canvas = sprites.get(ball.owner)?.canvas ?? document.createElement('canvas');
        if (canvas.width !== side) canvas.width = canvas.height = side;
        const g = canvas.getContext('2d') as CanvasRenderingContext2D;
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, side, side);
        g.translate(side / 2, side / 2);
        drawBall(g, ball, scale, paints(ball));
        light(g, ball.r * scale);
        const { axes, r } = ball;
        sprites.set(ball.owner, { canvas, key, front: axes[2], side: axes[0], r, age: 0 });
      }
      return behind;
    },
    get: (ball: Ball) => sprites.get(ball.owner)?.canvas,
    clear: () => sprites.clear(),
  };
}
