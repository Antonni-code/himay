import type { Rgb } from '../gl/frame.ts';
import { K, type Strands } from '../strands.ts';
import { DOWN, LONGEST, period, strip, WAYS } from './strip.ts';
import { lit, numberOf, shade } from './tone.ts';

type Canvas = CanvasRenderingContext2D;
const CROWD = 120;
/** On yarn thinner than this, in pixels of the screen, nobody sees a twist. */
const FINE = 4.5;
/** How far the edges of two pieces of yarn may stand apart in a bow, in pixels, before it gets corners. */
const GAP = 0.6;
export type Wear = {
  tone: Rgb;
  width: number;
  dark: boolean;
  alpha?: number;
  /** Another colour for one of its plies. */
  ply?: Rgb | null;
  /** Lies on yarn that has thrown its shadow already. */
  bare?: boolean;
  flow?: number;
};

/** Yarn on one canvas: its shadow, then the yarn itself, cut in short pieces from pictures of straight yarn. */
export function drawYarn(g: Canvas, strands: Strands, slots: number[], wear: Wear): void {
  const { tone, width, alpha = 1, ply = null } = wear;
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
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const crowd = slots.length >= CROWD;
  // A crowd of threads lies in its own shade, and would take too long.
  if (!crowd && !wear.bare) {
    path(width * 0.45);
    // The shade of thick yarn gets lighter towards its edge.
    const layers = width < 11 ? [1.3] : [1.75, 1.35, 0.95];
    for (const wide of layers) brush(shade((wear.dark ? 0.3 : 0.14) / layers.length), width * wide);
  }
  if (width * g.getTransform().a >= FINE && !crowd) twisted(g, strands.points(), slots, wear);
  else {
    path(0);
    brush(lit(tone, 0.42), width);
    brush(lit(tone, 0.95), width * 0.8);
    if (ply) brush(lit(ply, 0.95), width * 0.36);
  }
  g.lineCap = 'butt';
  g.globalAlpha = 1;
}

/** Pictures of straight yarn, one for each direction, made when they are needed for the first time. */
const kept = new Map<string, (HTMLCanvasElement | undefined)[]>();
function straight(
  thick: number,
  tone: Rgb,
  dark: boolean,
  ply: Rgb | null = null,
): (angle: number) => HTMLCanvasElement {
  const key = `${thick} ${dark} ${numberOf(tone)} ${ply && numberOf(ply)}`;
  let ways = kept.get(key);
  if (!ways) {
    if (kept.size > 40) kept.clear();
    ways = new Array(WAYS).fill(undefined);
    kept.set(key, ways);
  }
  const all = ways;
  return (angle) => {
    const way = Math.round((angle / (Math.PI * 2)) * WAYS + WAYS) % WAYS;
    all[way] ??= strip(thick, way, tone, dark, ply);
    return all[way];
  };
}
/** The same for one piece alone. */
export const piece = (thick: number, angle: number, tone: Rgb, dark: boolean): HTMLCanvasElement =>
  straight(thick, tone, dark)(angle);

/** One yarn over several strands, from its free end on. The twist belongs to the yarn and moves along with it. */
function twisted(g: Canvas, points: Float32Array, slots: number[], wear: Wear): void {
  const { width, flow = 0 } = wear;
  const base = g.getTransform();
  const scale = base.a;
  // Whole pixels, and only a few sizes of them, or a yarn that gets thicker would need a new picture every time.
  const thick = Math.max(4, Math.round((width * scale) / 2) * 2);
  const high = Math.ceil(thick * DOWN);
  const fits = (width * scale) / thick;
  const round = period(thick);
  const picture = straight(thick, wear.tone, wear.dark, wear.ply);
  const longest = (LONGEST * thick * fits) / scale;
  const bend = Math.min(0.3, GAP / (thick / 2));
  const read = (i: number) => points[i] as number;
  /** Cuts a piece that begins `run` pixels along the yarn, and lays it from one point to the other. */
  const lay = (ax: number, ay: number, bx: number, by: number, run: number) => {
    const dx = bx - ax;
    const dy = by - ay;
    const long = Math.hypot(dx, dy);
    if (long < 0.01) return;
    const cos = (dx / long) * fits;
    const sin = (dy / long) * fits;
    const start = ((((run * scale) / fits) % round) + round) % round;
    // Pieces reach a little into each other, so that no light falls through between them.
    const cut = (long * scale) / fits + 1.5;
    g.setTransform(cos, sin, -sin, cos, ax * scale + base.e, ay * scale + base.f);
    g.drawImage(picture(Math.atan2(dy, dx)), start, 0, cut, high, 0, -high / 2, cut, high);
  };
  const first = (slots[0] as number) * K * 4;
  // The free end of the long yarn is round. Those of cords are in a drop.
  if (wear.flow !== undefined && read(first + 3) < 1) {
    const [x, y] = [read(first), read(first + 1)];
    const [dx, dy] = [read(first + 4) - x, read(first + 5) - y];
    const angle = Math.atan2(dy, dx);
    g.save();
    g.beginPath();
    g.ellipse(x, y, width * 0.42, width / 2, angle, 0, Math.PI * 2);
    g.clip();
    const long = Math.hypot(dx, dy) || 1;
    const [ex, ey] = [(dx / long) * width * 0.6, (dy / long) * width * 0.6];
    lay(x - ex, y - ey, x + ex, y + ey, read(first + 3) + flow - width * 0.6);
    g.restore();
  }
  let own = 0;
  for (const [part, slot] of slots.entries()) {
    const [before, after] = [slots[part - 1], slots[part + 1]];
    for (let k = 0; k < K - 1; k++) {
      // The points before and after, for the bow in between. This runs hundreds of times for every picture.
      const b = (slot * K + k) * 4;
      const c = b + 4;
      const a = k ? b - 4 : before === undefined ? b : (before * K + K - 2) * 4;
      const d = k < K - 2 ? c + 4 : after === undefined ? c : (after * K + 1) * 4;
      const [bx, by, cx, cy] = [read(b), read(b + 1), read(c), read(c + 1)];
      const far = Math.hypot(cx - bx, cy - by);
      // A strand that is part of nothing longer has not been measured.
      const measured = read(b + 3) !== read(c + 3);
      const from = measured ? read(b + 3) + flow : own;
      const to = measured ? read(c + 3) + flow : own + far;
      own += far;
      const turn = bent(cx - read(a), cy - read(a + 1), read(d) - bx, read(d + 1) - by);
      const pieces = Math.max(1, Math.ceil(far / longest), Math.ceil(turn / bend));
      if (pieces === 1 && measured) {
        // Where it lies nearly straight, one piece does for several points.
        let end = c;
        for (; k < K - 2; k++, end += 4) {
          const [nx, ny] = [read(end + 4), read(end + 5)];
          const on = bent(cx - bx, cy - by, nx - read(end), ny - read(end + 1));
          if (on > bend || Math.hypot(nx - bx, ny - by) > longest) break;
        }
        const run = read(end + 3) + flow;
        if (run < from) lay(read(end), read(end + 1), bx, by, run);
        else lay(bx, by, read(end), read(end + 1), from);
        continue;
      }
      let [px, py, run] = [bx, by, from];
      for (let i = 1; i <= pieces; i++) {
        const t = i / pieces;
        const nx = curve(read(a), bx, cx, read(d), t);
        const ny = curve(read(a + 1), by, cy, read(d + 1), t);
        const next = from + (to - from) * t;
        // Cords are measured from their tip. Laid the other way round their twist still fits together.
        if (to < from) lay(nx, ny, px, py, next);
        else lay(px, py, nx, ny, run);
        [px, py, run] = [nx, ny, next];
      }
    }
  }
  g.setTransform(base);
}

/** The angle between two ways. */
const bent = (ax: number, ay: number, bx: number, by: number): number =>
  Math.abs(Math.atan2(ax * by - ay * bx, ax * bx + ay * by));

/** A smooth line through four points, between the second and the third of them. */
const curve = (a: number, b: number, c: number, d: number, t: number): number =>
  b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
