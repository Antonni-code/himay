import type { Ball } from '../ball.ts';
import { route } from '../cord.ts';
import type { Scene } from '../gl/painter.ts';
import type { Pin } from '../pins.ts';
import { linear, type Rgb } from '../types.ts';
import type { V3 } from '../vec.ts';
import { YARN } from '../wind.ts';
import { css, plies } from './line.ts';
import { createSprites } from './sprites.ts';

const TAU = Math.PI * 2;
/** Milliseconds for one picture, and the least and the most of it that goes into the balls. */
const [PICTURE, LEAST, MOST] = [3.6, 0.8, 2];

/** The same table on Canvas 2D, seen from straight above, for computers whose graphics card cannot be used. A film is `exact`. */
export function createFlat(g: CanvasRenderingContext2D, exact = false) {
  const sprites = createSprites(exact);
  /** What everything but the balls has been taking. */
  let rest = PICTURE - MOST;

  /** A line of yarn, with its plies as light strokes and its shadow on the table. */
  const thread = (
    points: V3[],
    see: (q: V3) => V3,
    dye: Rgb,
    look: { red: Rgb | null; dim: number },
    shadow: boolean,
  ) => {
    const on = points.map(see);
    const thick = 2 * YARN * (on[on.length >> 1]?.[2] ?? 1);
    const sides = on.map(([x, y], n) => {
      const [before, after] = [on[n - 1] ?? [x, y, 1], on[n + 1] ?? [x, y, 1]] as [V3, V3];
      const [dx, dy] = [after[0] - before[0], after[1] - before[1]];
      const long = Math.hypot(dx, dy) || 1;
      return [-dy / long, dx / long] as const;
    });
    const way = (out: number, dx = 0, dy = 0) => {
      const at = on.map(([x, y], n) => {
        const [sx, sy] = sides[n] as readonly [number, number];
        return [x + sx * out + dx, y + sy * out + dy] as const;
      });
      g.beginPath();
      for (const [n, [x, y]] of at.entries()) {
        const next = at[n + 1];
        if (!n) g.moveTo(x, y);
        else if (next) g.quadraticCurveTo(x, y, (x + next[0]) / 2, (y + next[1]) / 2);
        else g.lineTo(x, y);
      }
    };
    const line = (colour: string, width: number, dash: number[] = [], shift = 0) => {
      g.strokeStyle = colour;
      g.lineWidth = width;
      g.setLineDash(dash);
      g.lineDashOffset = shift;
      g.stroke();
    };
    if (shadow) {
      way(0, thick * 0.4, thick * 0.45);
      line('rgb(5 5 40 / 22%)', thick * 1.7);
      return line('rgb(5 5 40 / 30%)', thick * 1.1);
    }
    way(0);
    const light = 1 - look.dim * 0.5;
    line(css(dye, 0.24 * light), thick);
    line(css(dye, light), thick * 0.86);
    if (look.red) line(css(look.red, light), thick * 0.84, [thick * 0.45, thick * 1.2]);
    const ply = (colour: string, width: number, out: number, dash: number[], shift: number) => {
      way(out * thick);
      line(colour, width, dash, shift);
    };
    if (thick > 3) plies(ply, dye, light, thick, 0);
    g.setLineDash([]);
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
      { table, view, ink, colours, paper, pins, leaks }: Scene,
      box: { w: number; h: number },
      density: number,
    ) {
      const began = performance.now();
      const { see } = view.eye;
      const [raw, red] = [linear(colours.wool), linear(colours.leak)];
      const dyes = colours.dyes.map(linear);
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
      const dyeOf = ({ dye }: Ball) => (dye < 0 ? raw : (dyes[dye % dyes.length] as Rgb));
      const yarns = balls.flatMap((ball) => {
        if (!ball.cord) return [];
        const from = table.parent(ball);
        const end = (one: Ball) => ({ x: one.x, y: one.y, r: one.r, z: one.r + one.up * 1.1 });
        const root = ball.root.fixed ? end(from) : null;
        return [{ ball, points: route(ball.cord, root, end(ball), ball.dye % 2 ? 1 : -1, ball.dye % 3) }];
      });
      const sure = (ball: Ball) => ball.leak === 'confirmed';
      const possible = (ball: Ball) => ball.leak === 'possible' && leaks;
      const run = (shadow: boolean) => {
        for (const { ball, points } of yarns) {
          const look = { red: possible(ball) ? red : null, dim: ball.dim };
          thread(points, see, sure(ball) ? red : dyeOf(ball), look, shadow);
        }
      };
      run(true);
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
      run(false);
      const paints = (ball: Ball) => ({
        own: dyeOf(ball),
        dyes,
        red,
        leaking: sure(ball) ? 1 : possible(ball) ? 0.5 : 0,
      });
      const time = Math.max(LEAST, Math.min(MOST, PICTURE - rest));
      const scaleOf = (ball: Ball) => see(middle(ball))[2] * density;
      const before = performance.now();
      const behind = sprites.draw(balls, scaleOf, paints, colours.table, time);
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
    clear: sprites.clear,
  };
}
