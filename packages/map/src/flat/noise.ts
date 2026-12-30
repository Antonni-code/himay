const SIZE = 256;
const GRID = Float32Array.from({ length: SIZE * SIZE }, (_, at) => {
  const sum = Math.sin((at % SIZE) * 12.99 + (at >> 8) * 78.23) * 43758.5;
  return sum - Math.floor(sum);
});

/** Soft noise from 0 to 1, as `grain` in `gl/wool.ts`. After `wrap` cells along x it starts over. */
export function grain(x: number, y: number, wrap = SIZE): number {
  const left = Math.floor(x);
  const top = Math.floor(y);
  let fx = x - left;
  let fy = y - top;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  const a = ((left % wrap) + wrap) % wrap;
  const b = a + 1 === wrap ? 0 : a + 1;
  const c = (top & 255) << 8;
  const d = ((top + 1) & 255) << 8;
  const one = GRID[c + (a & 255)] as number;
  const two = GRID[d + (a & 255)] as number;
  const up = one + ((GRID[c + (b & 255)] as number) - one) * fx;
  const down = two + ((GRID[d + (b & 255)] as number) - two) * fx;
  return up + (down - up) * fy;
}

const fract = (x: number) => x - Math.floor(x);
const hash = (x: number, y: number) => fract(Math.sin(x * 12.99 + y * 78.23) * 43758.5);

// A helper draws millions of pixels, so what wool looks like is worked out once and then looked up.
/** How much light plies and fibres leave, over a stretch of `LAYS` turns along and one thread across. */
const [LAYS, FINE, ACROSS] = [16, 40, 32];
const SPUN = new Float32Array(LAYS * FINE * ACROSS);
for (let row = 0, at = 0; row < ACROSS; row++) {
  const across = ((row + 0.5) / ACROSS) * 2 - 1;
  for (let x = 0; x < LAYS * FINE; x++, at++) {
    const lay = x / FINE;
    const wander = (grain(lay * 3, across * 2, LAYS * 3) - 0.5) * 0.22;
    const ply = Math.sqrt(Math.abs(Math.sin(Math.PI * (lay + wander))));
    const fibre =
      grain(lay * 8, across * 1.6, LAYS * 8) * 0.72 + grain(lay * 17, across * 3, LAYS * 17) * 0.28;
    SPUN[at] = (0.7 + 0.34 * ply) * (0.72 + 0.56 * fibre);
  }
}
export function spunAt(lay: number, across: number): number {
  const x = Math.floor(lay * FINE) % (LAYS * FINE);
  const y = Math.min(ACROSS - 1, ((across + 1) * ACROSS) >> 1);
  return SPUN[y * LAYS * FINE + (x < 0 ? x + LAYS * FINE : x)] as number;
}

/** One loose fibre that lies across the windings, or none, in every cell: how far off it is, and how much of it. */
const [CELLS, DOTS] = [16, 16];
const OFF = new Float32Array((CELLS * DOTS) ** 2).fill(1);
const MUCH = new Float32Array(OFF.length);
for (let y = 0, at = 0; y < CELLS * DOTS; y++)
  for (let x = 0; x < CELLS * DOTS; x++, at++) {
    const [cx, cy] = [Math.floor(x / DOTS), Math.floor(y / DOTS)];
    if (hash(cx + 5, cy + 5) < 0.4) continue;
    const turn = (hash(cx + 3, cy + 3) - 0.5) * 2.6;
    const [wx, wy] = [Math.cos(turn), Math.sin(turn)];
    const [ax, ay] = [(x + 0.5) / DOTS - cx - 0.5, (y + 0.5) / DOTS - cy - 0.5];
    const t = ax * wx + ay * wy;
    OFF[at] = Math.abs(ay * wx - ax * wy + (hash(cx + 9, cy + 9) - 0.5) * 1.4 * (t * t - 0.06));
    MUCH[at] = Math.max(0, Math.min(1, (0.45 - Math.abs(t)) / 0.3));
  }
/** `thin` is half of how thick a fibre is, in cells. */
export function fluffAt(x: number, y: number, thin: number): number {
  const at = ((Math.floor(y * DOTS) & 255) << 8) | (Math.floor(x * DOTS) & 255);
  const off = OFF[at] as number;
  return off < thin ? (1 - off / thin) * (MUCH[at] as number) : 0;
}
