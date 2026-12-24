import { chance } from './types.ts';

/** Points per strand. */
export const K = 18;
/** Numbers per point as the graphics card reads them. */
const FOUR = 4;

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

  return {
    /** Every point as x, y, z and a spare, strand after strand. */
    points: () => now,
    count: () => size,
    add(): number {
      if ((size + 1) * K * FOUR > now.length) grow(Math.max(160, size * 2));
      return size++;
    },
    /** A ring around the ball, seen at an angle, that passes through the given point of it. */
    loop(slot: number, name: string, core: Core, scale: number, at?: { x: number; y: number }, spin = 0) {
      // No two rings are quite as wide, or the ball would look machined.
      const radius = core.r * scale * (at ? 1 : 0.9 + 0.1 * chance(name, 7));
      const turn = chance(name, 2) * Math.PI * 2;
      const far = Math.sqrt(chance(name, 3)) * 0.97;
      const ux = at ? (at.x - core.x) / core.r : Math.cos(turn) * far;
      const uy = at ? (at.y - core.y) / core.r : Math.sin(turn) * far;
      const uz = Math.sqrt(Math.max(0, 1 - ux * ux - uy * uy));
      const lean = chance(name, 4) * Math.PI * 2;
      const [ax, ay, az] = [Math.cos(lean), Math.sin(lean), chance(name, 5) - 0.5];
      let [qx, qy, qz] = [uy * az - uz * ay, uz * ax - ux * az, ux * ay - uy * ax];
      const long = Math.hypot(qx, qy, qz) || 1;
      [qx, qy, qz] = [qx / long, qy / long, qz / long];
      const [cos, sin] = [Math.cos(spin), Math.sin(spin)];
      for (let k = 0; k < K; k++) {
        const t = (k / (K - 1)) * Math.PI * 2;
        const [c, s] = [Math.cos(t) * radius, Math.sin(t) * radius];
        const j = (slot * K + K - 1 - k) * FOUR;
        const [x, z] = [ux * c + qx * s, uz * c + qz * s];
        goal[j] = core.x + x * cos + z * sin;
        goal[j + 1] = core.y + uy * c + qy * s;
        goal[j + 2] = z * cos - x * sin;
      }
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
      for (let pass = 0; pass < 2; pass++) {
        for (let point = 0; point < size * K; point++) {
          const j = point * FOUR;
          const pull = 70 + (90 * (point % K)) / (K - 1);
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
