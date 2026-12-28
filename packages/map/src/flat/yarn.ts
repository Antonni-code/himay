import type { Tones } from '../dress.ts';
import { K, type Strands } from '../strands.ts';
import { lit, shade } from './tone.ts';

type Canvas = CanvasRenderingContext2D;
const CROWD = 120;
type Wear = { tone: Tones['yarn']; width: number; alpha?: number; dash?: boolean; flow?: number };

/** Yarn with a brush: its shadow, its dark edge, its body, the light on it and the marks of its twist. */
export function drawYarn(g: Canvas, strands: Strands, slots: number[], wear: Wear): void {
  const { tone, width, alpha = 1, dash = false, flow = 0 } = wear;
  if (!slots.length || width < 0.3) return;
  const path = (by: number) => {
    g.save();
    g.translate(by, by);
    g.beginPath();
    for (const slot of slots) strands.trace(g, slot);
    g.restore();
  };
  const brush = (colour: string, wide: number) => {
    g.strokeStyle = colour;
    g.lineWidth = wide;
    g.stroke();
  };
  g.globalAlpha = alpha;
  g.lineCap = dash ? 'butt' : 'round';
  g.lineJoin = 'round';
  if (dash) g.setLineDash([9, 7]);
  // A crowd of threads lies in its own shade, and would take too long.
  if (slots.length < CROWD) {
    path(width * 0.45);
    brush(shade(0.16), width * 1.25);
  }
  path(0);
  brush(lit(tone, 0.42), width);
  brush(lit(tone, 0.95), width * 0.8);
  if (width > 3.5) {
    path(-width * 0.12);
    brush('rgba(255, 250, 238, 0.3)', width * 0.3);
  }
  g.setLineDash([]);
  g.lineCap = 'butt';
  if (width > 3.5) {
    g.beginPath();
    for (const slot of slots) twist(g, strands.points(), slot, width, flow);
    g.strokeStyle = shade(0.4);
    g.lineWidth = Math.max(0.6, width * 0.11);
    g.stroke();
  }
  g.globalAlpha = 1;
}

/** Marks at even distances along a strand. On the long yarn they go on from one strand to the next. */
function twist(g: Canvas, points: Float32Array, slot: number, width: number, flow: number): void {
  const step = width * 0.8;
  let next = Number.NaN;
  let ran = 0;
  for (let k = 0; k < K - 1; k++) {
    const j = (slot * K + k) * 4;
    const [ax, ay, bx, by] = [points[j], points[j + 1], points[j + 4], points[j + 5]] as [
      number,
      number,
      number,
      number,
    ];
    const far = Math.hypot(bx - ax, by - ay);
    if (far < 0.01) continue;
    if (Number.isNaN(next)) {
      const from = (points[j + 3] as number) + flow;
      next = Math.ceil(from / step) * step - from;
    }
    const [tx, ty] = [(bx - ax) / far, (by - ay) / far];
    for (; next < ran + far; next += step) {
      const [x, y] = [ax + tx * (next - ran), ay + ty * (next - ran)];
      const [lx, ly] = [tx * width * 0.26, ty * width * 0.26];
      const [nx, ny] = [-ty * width * 0.38, tx * width * 0.38];
      g.moveTo(x - lx - nx, y - ly - ny);
      g.lineTo(x + lx + nx, y + ly + ny);
    }
    ran += far;
  }
}
