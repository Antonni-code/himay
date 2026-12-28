import type { Tones } from '../dress.ts';
import { lit, shade } from './tone.ts';

type Canvas = CanvasRenderingContext2D;
/** Loading is an empty skin, `group` stands for several small ones together. */
export type Drop = {
  x: number;
  y: number;
  r: number;
  tone: Tones['yarn'] | null;
  kind: 'full' | 'loading' | 'group';
};

/** Radii that are kept as pictures. A crowd of drops is far too slow to paint one by one. */
const SIZES = [8, 24, 72, 200];
/** How much room its shadow needs, in radii. */
const ROOM = 1.4;
const kept = new Map<string, HTMLCanvasElement>();

/** Water on yarn. `scale` is how many pixels the canvas has for one of the page. */
export function drawDrop(g: Canvas, drop: Drop, dark: boolean, scale: number): void {
  const { x, y, r, tone, kind } = drop;
  if (r < 0.5) return;
  const size = SIZES.find((each) => each >= r * scale) ?? 200;
  const key = [kind, tone?.map((part) => part.toFixed(3)), dark, size].join();
  let picture = kept.get(key);
  if (!picture) {
    picture = document.createElement('canvas');
    picture.width = picture.height = Math.ceil(size * ROOM * 2);
    const middle = picture.width / 2;
    paint(picture.getContext('2d') as Canvas, { ...drop, x: middle, y: middle, r: size }, dark);
    // Another look brings other colours. The old ones are not needed again soon.
    if (kept.size > 60) kept.clear();
    kept.set(key, picture);
  }
  const half = (picture.width / 2 / size) * r;
  g.drawImage(picture, x - half, y - half, half * 2, half * 2);
}

/** What lies under it is seen through it, with a window of light above and a warm spot below. */
function paint(g: Canvas, { x, y, r, tone, kind }: Drop, dark: boolean): void {
  const round = (radius: number, by = 0) => {
    g.beginPath();
    g.arc(x + by, y + by, radius, 0, Math.PI * 2);
  };
  const full = kind !== 'loading';
  if (full) {
    g.fillStyle = shade(dark ? 0.34 : 0.17);
    round(r * 1.02, r * 0.24);
    g.fill();
  }
  // Bright where the light leaves it, dark where it comes in.
  const body = g.createRadialGradient(x + r * 0.38, y + r * 0.45, 0, x, y, r);
  const strong = full ? 1 : 0.3;
  const glow = tone ? lit(tone, 1.25, 0.92 * strong) : `rgba(255, 250, 236, ${(dark ? 0.5 : 0.72) * strong})`;
  const middle = tone
    ? lit(tone, 0.95, 0.84 * strong)
    : `rgba(255, 250, 240, ${(dark ? 0.16 : 0.3) * strong})`;
  body.addColorStop(0, glow);
  body.addColorStop(0.55, middle);
  body.addColorStop(1, tone ? lit(tone, 0.55, 0.9 * strong) : shade((dark ? 0.5 : 0.3) * strong));
  g.fillStyle = body;
  round(r);
  g.fill();
  g.strokeStyle = tone ? lit(tone, 0.6) : dark ? 'rgba(255, 252, 244, 0.5)' : shade(0.5);
  g.lineWidth = Math.max(r < 9 ? 1.2 : 0.8, r * 0.07);
  round(r - g.lineWidth / 2);
  g.stroke();
  if (kind === 'group') {
    round(r * 0.66);
    g.stroke();
  }
  g.fillStyle = `rgba(255, 255, 255, ${full ? 0.9 : 0.5})`;
  g.beginPath();
  g.ellipse(x - r * 0.38, y - r * 0.44, r * 0.26, r * 0.16, -0.75, 0, Math.PI * 2);
  g.fill();
}
