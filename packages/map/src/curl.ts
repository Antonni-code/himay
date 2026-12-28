import { TURN } from './coil.ts';
import { find, read } from './measure.ts';

/** The end of a cord, as long as the drops on it need, and how far its turns lie apart. */
export type Curl = { length: number; pitch: number };

/** A short end only bends over. The longer it gets, the closer it curls up, like a tendril. */
const OPEN = 42;
const CLOSES = 170;
const hole = ({ length, pitch }: Curl): number => pitch * 0.7 + OPEN * Math.exp(-length / CLOSES);

/** How far from the middle of the curl a place is, `u` pixels before the tip, and by what angle it has gone round. */
export function curled(curl: Curl, u: number): [far: number, angle: number] {
  const inner = hole(curl);
  const far = Math.sqrt(inner * inner + (Math.max(0, u) * curl.pitch) / Math.PI);
  return [far, (TURN * (far - inner)) / curl.pitch];
}

const SAMPLES = 24;
/** The middle of all that hangs on it, seen from the middle of the curl, and how far it reaches from there. */
export function span(curl: Curl): { x: number; y: number; reach: number } {
  const spots = Array.from({ length: SAMPLES + 1 }, (_, n) => {
    const [far, angle] = curled(curl, (curl.length * n) / SAMPLES);
    return [Math.cos(angle) * far, Math.sin(angle) * far] as const;
  });
  const mean = (axis: 0 | 1) => spots.reduce((sum, spot) => sum + spot[axis], 0) / spots.length;
  const [x, y] = [mean(0), mean(1)];
  return { x, y, reach: Math.max(...spots.map(([a, b]) => Math.hypot(a - x, b - y))) };
}

/** Points of the stem, and how fine the curl is worked out. */
const STEM = 30;
const FINE = 0.2;
export const MOST_POINTS = STEM + 170;

export type Route = {
  /** x and y after each other, from the yarn to the tip. */
  points: Float64Array;
  /** How much cord there is up to each point. */
  length: Float64Array;
  count: number;
  /** How much of it is stem. */
  stem: number;
  /** What `span` said about its curl, for as long as that stays the same. */
  middle: Curl & ReturnType<typeof span>;
};
export const emptyRoute = (): Route => ({
  points: new Float64Array(MOST_POINTS * 2),
  length: new Float64Array(MOST_POINTS),
  count: 0,
  stem: 0,
  middle: { length: -1, pitch: 0, x: 0, y: 0, reach: 0 },
});

type Way = {
  /** Where it leaves the yarn, and which way that lies there. */
  from: readonly [number, number];
  heading: readonly [number, number];
  /** The middle of its drops. */
  to: readonly [number, number];
  curl: Curl;
  /** Which way round it curls. */
  side: 1 | -1;
  /** By how much its stem is thrown to the side right now, and which part of it most, from 0 to 1. */
  shake: number;
  peak?: number;
};

/** The way of a cord: out of the yarn in the direction in which that lies, over in one bow, and round to its tip. */
export function route({ from, heading, to, curl, side, shake, peak = 0.5 }: Way, into: Route): Route {
  const { points, length } = into;
  if (into.middle.length !== curl.length || into.middle.pitch !== curl.pitch)
    into.middle = { ...curl, ...span(curl) };
  const { middle } = into;
  const [far, whole] = curled(curl, curl.length);
  let turned = 0;
  let [cx, cy] = to;
  let entry = 0;
  // The curl is turned so that the stem runs into it without a kink. That moves its middle, so it takes a few rounds.
  for (let n = 0; n < 5; n++) {
    const [dx, dy] = [from[0] - cx, from[1] - cy];
    const away = Math.max(far * 1.001, Math.hypot(dx, dy));
    entry = Math.atan2(dy, dx) - side * Math.acos(far / away);
    turned = entry - side * whole;
    const [cos, sin] = [Math.cos(turned), Math.sin(turned)];
    const [mx, my] = [middle.x, middle.y * side];
    cx = to[0] - (mx * cos - my * sin);
    cy = to[1] - (mx * sin + my * cos);
  }
  const [ex, ey] = [cx + Math.cos(entry) * far, cy + Math.sin(entry) * far];
  const wide = Math.hypot(ex - from[0], ey - from[1]);
  const [hx, hy] = [side * Math.sin(entry), -side * Math.cos(entry)];
  const [ax, ay] = [from[0] + heading[0] * wide * 0.5, from[1] + heading[1] * wide * 0.5];
  const [bx, by] = [ex - hx * wide * 0.42, ey - hy * wide * 0.42];
  let i = 0;
  const put = (x: number, y: number) => {
    points[i * 2] = x;
    points[i * 2 + 1] = y;
    length[i] = i
      ? (length[i - 1] as number) +
        Math.hypot(x - (points[i * 2 - 2] as number), y - (points[i * 2 - 1] as number))
      : 0;
    i++;
  };
  const [nx, ny] = [-(ey - from[1]) / (wide || 1), (ex - from[0]) / (wide || 1)];
  const skew = Math.log(0.5) / Math.log(Math.max(0.15, Math.min(0.85, peak)));
  for (let n = 0; n < STEM; n++) {
    const t = n / (STEM - 1);
    const s = 1 - t;
    const a = s * s * s;
    const b = 3 * s * s * t;
    const c = 3 * s * t * t;
    const d = t * t * t;
    const by_ = shake * Math.sin(Math.PI * t ** skew);
    put(from[0] * a + ax * b + bx * c + ex * d + nx * by_, from[1] * a + ay * b + by * c + ey * d + ny * by_);
  }
  into.stem = length[STEM - 1] as number;
  const steps = Math.min(MOST_POINTS - STEM, Math.max(3, Math.ceil(whole / FINE)));
  const inner = curled(curl, 0)[0];
  for (let n = steps - 1; n >= 0; n--) {
    // Even angles, not even lengths: the inner turns are bent more.
    const at = inner + ((far - inner) * n) / steps;
    const angle = turned + (side * TURN * (at - inner)) / curl.pitch;
    put(cx + Math.cos(angle) * at, cy + Math.sin(angle) * at);
  }
  into.count = i;
  return into;
}

/** The place so many pixels after the beginning of a cord. */
export function along({ points, length, count }: Route, s: number): [number, number] {
  const at = find(length, count, s);
  return [read(points, 2, 0, at), read(points, 2, 1, at)];
}
