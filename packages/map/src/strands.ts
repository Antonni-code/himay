import { chance } from './types.ts';
import { type Core, K, type Path, type Point, SIDE, THREAD } from './unwind.ts';

export { type Core, K, type Point, THREAD };

/** Numbers per point as the graphics card reads them. */
const FOUR = 4;
/** Which winding lies over which, in thicknesses. The core of the ball is at 0. */
export const levelOf = (slot: number): number => 1 + ((Math.floor(slot / SIDE) * 5) % 17) * 1.3;
/** What the site itself loads lies over every winding. */
export const TOP = 25;

/** Where a number of a path is kept: three to a point there, four here. */
const place = (slot: number, at: number): number => (slot * K + Math.floor(at / 3)) * FOUR + (at % 3);

export type Poke = { at: Point; reach: number; push: number };

/** Every strand is a row of points on springs, in space. Flat arrays, so a frame touches little memory. */
export function createStrands() {
  let size = 0;
  let now = new Float32Array(0);
  let speed = new Float32Array(0);
  let goal = new Float32Array(0);
  /** Strands that lie where they should. Their springs have nothing to do until something moves them. */
  let asleep = new Uint8Array(0);

  const grow = (count: number) => {
    const wider = (old: Float32Array<ArrayBuffer>) => {
      const next = new Float32Array(count * K * FOUR);
      next.set(old);
      return next;
    };
    [now, speed, goal] = [wider(now), wider(speed), wider(goal)];
    const longer = new Uint8Array(count);
    longer.set(asleep);
    asleep = longer;
  };
  const read = (slot: number, k: number): [number, number, number] => {
    const j = (slot * K + k) * FOUR;
    return [now[j] as number, now[j + 1] as number, now[j + 2] as number];
  };

  const isClosed = (j: number): boolean => {
    for (let i = j; i < j + 3; i++)
      if (Math.abs((goal[i] as number) - (goal[i + (K - 1) * FOUR] as number)) >= 0.5) return false;
    return true;
  };

  return {
    /** Every point as x, y, z and a spare, strand after strand. */
    points: () => now,
    count: () => size,
    add(): number {
      if ((size + 1) * K * FOUR > now.length) grow(Math.max(160, size * 2));
      return size++;
    },
    /** Says where a strand should be. It gets there on its springs. */
    lay(slot: number, path: Path) {
      asleep[slot] = 0;
      for (let point = 0; point < K * 3; point++) goal[place(slot, point)] = path[point] as number;
    },
    /** Moves a strand as far as the place where it should be has moved. What else pulls at it stays with its springs. */
    carry(slot: number, path: Path) {
      for (let point = 0; point < K * 3; point++) {
        const i = place(slot, point);
        const to = path[point] as number;
        now[i] = (now[i] as number) + to - (goal[i] as number);
        goal[i] = to;
      }
    },
    /** Turns and scales a strand together with the ball it lies on. */
    swing(slot: number, { x, y }: Core, scale: number, cos: number, sin: number) {
      const to = (slot + 1) * K * FOUR;
      for (const row of [now, goal])
        for (let j = slot * K * FOUR; j < to; j += FOUR) {
          const [dx, dz] = [((row[j] as number) - x) * scale, (row[j + 2] as number) * scale];
          row[j] = x + dx * cos + dz * sin;
          row[j + 1] = y + ((row[j + 1] as number) - y) * scale;
          row[j + 2] = dz * cos - dx * sin;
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
      if (poke) asleep.fill(0);
      for (let slot = 0; slot < size; slot++) {
        if (asleep[slot]) continue;
        // The free end of a thread leads. A winding has none, so it moves as one.
        const closed = isClosed(slot * K * FOUR);
        let own = 0;
        for (let point = 0; point < K * 2; point++) {
          const k = point % K;
          const j = (slot * K + k) * FOUR;
          if (!k) own = 0;
          const pull = closed ? 110 : 70 + (90 * k) / (K - 1);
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
            if (moving > own) own = moving;
          }
        }
        if (own > most) most = own;
        if (!poke && own < 0.05) asleep[slot] = 1;
      }
      return most > 0.4;
    },
    /** Shakes the whole ball, every strand its own way. */
    pluck(core: Core, push: number) {
      asleep.fill(0);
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
    /** Runs for every strand of every flat picture, so it makes nothing that has to be thrown away. */
    trace(path: CanvasRenderingContext2D, slot: number) {
      let j = slot * K * FOUR;
      const last = j + (K - 1) * FOUR;
      path.moveTo(now[j] as number, now[j + 1] as number);
      for (j += FOUR; j < last; j += FOUR) {
        const [x, y] = [now[j] as number, now[j + 1] as number];
        path.quadraticCurveTo(
          x,
          y,
          (x + (now[j + FOUR] as number)) / 2,
          (y + (now[j + FOUR + 1] as number)) / 2,
        );
      }
      path.lineTo(now[last] as number, now[last + 1] as number);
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
