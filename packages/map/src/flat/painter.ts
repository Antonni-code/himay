import type { Ball } from '../ball.ts';
import type { Scene } from '../gl/painter.ts';
import type { Pin } from '../pins.ts';
import { type Strand, strandsOf } from '../strands.ts';
import { type Leak, linear, type Rgb, spunIn } from '../types.ts';
import type { V3 } from '../vec.ts';
import { YARN } from '../wind.ts';
import { createCords } from './cord.ts';
import { createSprites } from './sprites.ts';

const TAU = Math.PI * 2;
const css = ([r, g, b]: Rgb, by = 1) =>
  `rgb(${[r, g, b].map((v) => Math.round(255 * Math.min(1, v * by) ** (1 / 2.2))).join(' ')})`;
/** Milliseconds for one picture, and the least and the most of it that goes into the balls. */
const [PICTURE, LEAST, MOST] = [3.6, 0.8, 2];

/** The same table on Canvas 2D, seen from straight above, for computers whose graphics card cannot be used. A film is `exact`. */
export function createFlat(g: CanvasRenderingContext2D, exact = false) {
  const [sprites, cords] = [createSprites(exact), createCords(g, exact ? Number.POSITIVE_INFINITY : 6)];
  /** What everything but the balls has been taking. */
  let rest = PICTURE - MOST;

  /** The shadow of a loose yarn on the table. */
  const fall = ({ points }: Strand, see: (q: V3) => V3) => {
    const on = points.map(see);
    const thick = 2 * YARN * (on[on.length >> 1]?.[2] ?? 1);
    g.beginPath();
    for (const [n, [x, y]] of on.entries()) {
      const [at, next] = [[x + thick * 0.4, y + thick * 0.45] as const, on[n + 1]];
      if (!n) g.moveTo(...at);
      else if (next)
        g.quadraticCurveTo(...at, (at[0] + next[0] + thick * 0.4) / 2, (at[1] + next[1] + thick * 0.45) / 2);
      else g.lineTo(...at);
    }
    for (const [colour, width] of [
      ['rgb(5 5 40 / 22%)', 1.7],
      ['rgb(5 5 40 / 30%)', 1.1],
    ] as const) {
      g.strokeStyle = colour;
      g.lineWidth = thick * width;
      g.stroke();
    }
  };
  const pinned = ({ foot, head, r }: Pin, see: (q: V3) => V3, colour: Rgb) => {
    const [[fx, fy], [x, y, size]] = [see(foot), see(head)];
    g.strokeStyle = 'rgb(190 195 205)';
    g.lineWidth = Math.max(1, r * 0.26 * size);
    g.beginPath();
    g.moveTo(fx, fy);
    g.lineTo(x, y);
    g.stroke();
    const wide = r * size;
    const glass = g.createRadialGradient(x - wide * 0.35, y - wide * 0.4, 0, x, y, wide);
    glass.addColorStop(0, '#fff');
    glass.addColorStop(0.22, css(colour, 1.25));
    glass.addColorStop(0.8, css(colour, 0.62));
    glass.addColorStop(1, css(colour, 0.9));
    g.fillStyle = glass;
    g.beginPath();
    g.arc(x, y, wide, 0, TAU);
    g.fill();
  };

  return {
    /** Says if some pictures of balls still are behind. */
    paint(
      { table, view, ink, colours, paper, pins, tail, leaks }: Scene,
      box: { w: number; h: number },
      density: number,
    ) {
      const began = performance.now();
      const { see } = view.eye;
      const [raw, red] = [linear(colours.wool), linear(colours.leak)];
      const dyes = colours.dyes.map(spunIn);
      const { w, h } = box;
      const lamp = g.createRadialGradient(w * 0.42, h * 0.4, 0, w * 0.5, h * 0.5, Math.hypot(w, h) * 0.62);
      lamp.addColorStop(0, css(paper, colours.dark ? 1.25 : 1.45));
      lamp.addColorStop(1, css(paper, colours.dark ? 0.35 : 0.6));
      g.fillStyle = lamp;
      g.fillRect(0, 0, w, h);
      const { on, area } = ink.now();
      const [corner, end] = [see([area[0], area[1] + area[3], 0]), see([area[0] + area[2], area[1], 0])];
      g.globalAlpha = on;
      if (on) g.drawImage(ink.canvas, corner[0], corner[1], end[0] - corner[0], end[1] - corner[1]);
      g.globalAlpha = 1;

      const balls = table.balls().filter(({ self, cord }) => self || cord);
      const middle = (ball: Ball): V3 => [ball.x, ball.y, ball.r + ball.up * 1.1];
      const dyeOf = ({ dye }: { dye: number }) => (dye < 0 ? raw : (dyes[dye % dyes.length] as Rgb));
      const sure = ({ leak }: { leak: Leak }) => leak === 'confirmed';
      const possible = ({ leak }: { leak: Leak }) => leak === 'possible' && leaks;
      const strands = strandsOf(table, tail);
      cords.begin();
      for (const one of strands) fall(one, see);
      for (const ball of balls) {
        const [x, y, size] = see(middle(ball));
        const [r, far] = [ball.r * size, (0.42 + ball.up * 0.08) * ball.r * size];
        const shade = g.createRadialGradient(
          x + far,
          y + far * 1.1,
          r * 0.35,
          x + far,
          y + far * 1.1,
          r * 1.35,
        );
        shade.addColorStop(0, 'rgb(5 5 40 / 62%)');
        shade.addColorStop(0.55, 'rgb(5 5 40 / 38%)');
        shade.addColorStop(1, 'rgb(5 5 40 / 0%)');
        g.fillStyle = shade;
        g.beginPath();
        g.arc(x + far, y + far * 1.1, r * 1.35, 0, TAU);
        g.fill();
      }
      for (const one of strands)
        cords.draw(one, see, {
          tone: sure(one) ? red : dyeOf(one),
          red: possible(one) ? red : null,
          dim: one.dim,
        });
      const paints = (ball: Ball) => ({
        own: dyeOf(ball),
        dyes,
        red,
        leaking: sure(ball) ? 1 : possible(ball) ? 0.5 : 0,
      });
      const time = Math.max(LEAST, Math.min(MOST, PICTURE - rest));
      const scaleOf = (ball: Ball) => see(middle(ball))[2] * density;
      const before = performance.now();
      const behind = sprites.draw(balls, scaleOf, paints, colours.table, time, tail?.ring ?? null);
      const after = performance.now();
      for (const ball of [...balls].sort((a, b) => a.r + a.up - b.r - b.up)) {
        const [picture, [x, y, size]] = [sprites.get(ball), see(middle(ball))];
        if (!picture) continue;
        const r = ball.r * size * 1.04;
        g.drawImage(picture, x - r, y - r, r * 2, r * 2);
        if (ball.dim < 0.02) continue;
        g.fillStyle = css(paper, 0.4);
        g.globalAlpha = ball.dim * 0.55;
        g.beginPath();
        g.arc(x, y, r * 0.96, 0, TAU);
        g.fill();
        g.globalAlpha = 1;
      }
      for (const pin of [...pins].sort((a, b) => a.head[2] - b.head[2])) {
        if (pin.head[2] < pin.ball.r * 0.9) continue;
        const bad = pin.mark.leak === 'confirmed' || (pin.mark.leak && leaks);
        pinned(pin, see, bad ? red : [0.9, 0.87, 0.8]);
      }

      rest += (before - began + performance.now() - after - rest) * 0.15;
      return behind;
    },
    clear() {
      sprites.clear();
      cords.clear();
    },
  };
}
