import { chance } from './types.ts';

/** Points per strand. */
export const K = 18;
/** Numbers per point as the graphics card reads them. */
const FOUR = 4;
/** How wide a thread is on a ball with a radius of 1. */
export const THREAD = 0.05;
/** Windings that lie side by side. */
const SIDE = 6;
/** Which winding lies over which, in thicknesses. The core of the ball is at 0. */
export const levelOf = (slot: number): number => 1 + ((Math.floor(slot / SIDE) * 5) % 17) * 1.3;
/** What the site itself loads lies over every winding. */
export const TOP = 25;

export type Point = readonly [x: number, y: number, z: number];
export type Core = { x: number; y: number; r: number };
export type Poke = { at: Point; reach: number; push: number };

/** Every strand is a row of points on springs, in space. Flat arrays, so a frame touches little memory. */
export function createStrands() {
  let size = 0;
  let now = new Float32Array(0);
  let speed = new Float32Array(0);
  let goal = new Float32Array(0);

  const grow = (count: number) => {
    const wider = (old: Float32Array<ArrayBuffer>) => {
      const next = new Float32Array(count * K * FOUR);
      next.set(old);
      return next;
    };
    [now, speed, goal] = [wider(now), wider(speed), wider(goal)];
  };
  const read = (slot: number, k: number): [number, number, number] => {
    const j = (slot * K + k) * FOUR;
    return [now[j] as number, now[j + 1] as number, now[j + 2] as number];
  };

  /** A circle around the ball. `beside` moves it sideways, as a parallel on a globe lies beside the equator. */
  const ring = (
    slot: number,
    core: Core,
    r: number,
    u: Point,
    across: Point,
    beside: number,
    spin: number,
  ) => {
    const [ux, uy, uz] = u;
    const [ax, ay, az] = across;
    let [qx, qy, qz] = [uy * az - uz * ay, uz * ax - ux * az, ux * ay - uy * ax];
    const long = Math.hypot(qx, qy, qz) || 1;
    [qx, qy, qz] = [qx / long, qy / long, qz / long];
    const [px, py, pz] = [uy * qz - uz * qy, uz * qx - ux * qz, ux * qy - uy * qx];
    const [cos, sin] = [Math.cos(spin), Math.sin(spin)];
    const [wide, off] = [r * Math.cos(beside), r * Math.sin(beside)];
    for (let k = 0; k < K; k++) {
      const t = (k / (K - 1)) * Math.PI * 2;
      const [c, s] = [Math.cos(t) * wide, Math.sin(t) * wide];
      const j = (slot * K + K - 1 - k) * FOUR;
      const [x, z] = [ux * c + qx * s + px * off, uz * c + qz * s + pz * off];
      goal[j] = core.x + x * cos + z * sin;
      goal[j + 1] = core.y + uy * c + qy * s + py * off;
      goal[j + 2] = z * cos - x * sin;
    }
  };

  const isClosed = (j: number) =>
    [0, 1, 2].every(
      (i) => Math.abs((goal[j + i] as number) - (goal[j + (K - 1) * FOUR + i] as number)) < 0.5,
    );

  return {
    /** Every point as x, y, z and a spare, strand after strand. */
    points: () => now,
    count: () => size,
    add(): number {
      if ((size + 1) * K * FOUR > now.length) grow(Math.max(160, size * 2));
      return size++;
    },
    /** A ring around the ball that passes through the given point of it. */
    loop(slot: number, name: string, core: Core, scale: number, at: { x: number; y: number }) {
      const [ux, uy] = [(at.x - core.x) / core.r, (at.y - core.y) / core.r];
      const uz = Math.sqrt(Math.max(0, 1 - ux * ux - uy * uy));
      const lean = chance(name, 4) * Math.PI * 2;
      const across = [Math.cos(lean), Math.sin(lean), chance(name, 5) - 0.5] as const;
      ring(slot, core, core.r * scale * 1.006, [ux, uy, uz], across, 0, 0);
    },
    /** One winding of the ball. A hand lays a few side by side before it turns the ball, and the next ones go over them. */
    wrap(slot: number, core: Core, scale: number, spin = 0) {
      const band = `band${Math.floor(slot / SIDE)}`;
      const [turn, tilt] = [chance(band, 2) * Math.PI * 2, chance(band, 3) * 2 - 1];
      const wide = Math.sqrt(1 - tilt * tilt);
      const from = [Math.cos(turn) * wide, tilt, Math.sin(turn) * wide] as const;
      const lean = chance(band, 4) * Math.PI * 2;
      const across = [Math.cos(lean), Math.sin(lean), chance(band, 5) - 0.5] as const;
      // No hand is exact, so neighbours lie a little closer or further apart.
      const beside = ((slot % SIDE) - SIDE / 2 + chance(String(slot), 6) * 0.3) * THREAD * 0.98;
      const radius = core.r * scale * (0.974 + 0.016 * chance(band, 7));
      ring(slot, core, radius, from, across, beside + (chance(band, 8) - 0.5) * 0.5, spin);
    },
    /** A curve from one point to another, bent through a third. */
    thread(slot: number, from: Point, bend: Point, to: Point) {
      for (let k = 0; k < K; k++) {
        const t = k / (K - 1);
        const q = 1 - t;
        const [a, b, c, d] = [q * q * q, 3 * q * q * t, 3 * q * t * t, t * t * t];
        for (let axis = 0; axis < 3; axis++) {
          const [s, m, e] = [from[axis], bend[axis], to[axis]] as Point;
          goal[(slot * K + k) * FOUR + axis] = a * s + b * m + c * (m + (e - m) * 0.35) + d * e;
        }
      }
    },
    /** Puts a strand, or all of them, where it is heading. */
    settle(slot?: number) {
      const [from, to] = slot === undefined ? [0, size] : [slot, slot + 1];
      now.set(goal.subarray(from * K * FOUR, to * K * FOUR), from * K * FOUR);
      speed.fill(0, from * K * FOUR, to * K * FOUR);
    },
    /** Moves everything by one frame. A poke parts the strands around it. False once nothing moves any more. */
    step(seconds: number, poke: Poke | null = null): boolean {
      const h = seconds / 2;
      let most = 0;
      let closed = false;
      for (let pass = 0; pass < 2; pass++) {
        for (let point = 0; point < size * K; point++) {
          const j = point * FOUR;
          // The free end of a thread leads. A winding has none, so it moves as one.
          if (point % K === 0) closed = isClosed(point * FOUR);
          const pull = closed ? 110 : 70 + (90 * (point % K)) / (K - 1);
          const drag = 1.55 * Math.sqrt(pull);
          let away = 0;
          if (poke) {
            const far = Math.hypot(
              (now[j] as number) - poke.at[0],
              (now[j + 1] as number) - poke.at[1],
              (now[j + 2] as number) - poke.at[2],
            );
            if (far < poke.reach) away = ((1 - far / poke.reach) ** 2 * poke.push) / Math.max(4, far);
          }
          for (let axis = 0; axis < 3; axis++) {
            const i = j + axis;
            const at = now[i] as number;
            const gap = (goal[i] as number) - at;
            const shove = away ? away * (at - (poke?.at[axis] as number)) : 0;
            const next = (speed[i] as number) + (pull * gap - drag * (speed[i] as number) + shove) * h;
            speed[i] = next;
            now[i] = at + next * h;
            const moving = Math.abs(next) + (away ? 0 : Math.abs(gap));
            if (moving > most) most = moving;
          }
        }
      }
      return most > 0.4;
    },
    /** Shakes the whole ball, every strand its own way. */
    pluck(core: Core, push: number) {
      for (let point = 0; point < size * K; point++) {
        const j = point * FOUR;
        const slot = Math.floor(point / K);
        // What is far from the ball is not shaken harder for it.
        const near = (axis: number, middle: number) =>
          Math.max(-1.2, Math.min(1.2, ((now[j + axis] as number) - middle) / core.r));
        const own = push * (chance(String(slot), 13) - 0.3);
        speed[j] = (speed[j] as number) + near(0, core.x) * own;
        speed[j + 1] = (speed[j + 1] as number) + near(1, core.y) * own;
        speed[j + 2] = (speed[j + 2] as number) + near(2, 0) * own;
      }
    },
    trace(path: CanvasRenderingContext2D, slot: number) {
      const o = slot * K * FOUR;
      const at = (k: number) => [now[o + k * FOUR] as number, now[o + k * FOUR + 1] as number] as const;
      path.moveTo(...at(0));
      for (let k = 1; k < K - 1; k++) {
        const [[x, y], [nx, ny]] = [at(k), at(k + 1)];
        path.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
      }
      path.lineTo(...at(K - 1));
    },
    /** The free end, where the mark sits. */
    end: (slot: number): [number, number, number] => read(slot, K - 1),
    /** A point part of the way along, from 0 to 1. */
    along(slot: number, share: number): [number, number] {
      const at = Math.min(K - 1.001, Math.max(0, share * (K - 1)));
      const q = at % 1;
      const [a, b] = [read(slot, Math.floor(at)), read(slot, Math.floor(at) + 1)];
      return [a[0] * (1 - q) + b[0] * q, a[1] * (1 - q) + b[1] * q];
    },
  };
}

export type Strands = ReturnType<typeof createStrands>;
