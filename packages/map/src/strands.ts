import type { Point } from './vector.ts';

/** Points per strand. */
export const K = 18;
/** The points of one strand, x, y and z after each other. The last one is the free end. */
export type Path = Float32Array;

/** Numbers per point as the graphics card reads them. */
const FOUR = 4;
/** Every strand is a row of points on springs, in space. Flat arrays, so a frame touches little memory. */
export function createStrands() {
  let size = 0;
  let now = new Float32Array(0);
  let speed = new Float32Array(0);
  let goal = new Float32Array(0);
  /** Strands that lie where they should. Their springs have nothing to do until something moves them. */
  let asleep = new Uint8Array(0);
  /** Strands that are part of a longer yarn. All their points hang on equal springs, or the parts would come apart. */
  let whole = new Uint8Array(0);

  const grow = (count: number) => {
    const wider = (old: Float32Array<ArrayBuffer>) => {
      const next = new Float32Array(count * K * FOUR);
      next.set(old);
      return next;
    };
    [now, speed, goal] = [wider(now), wider(speed), wider(goal)];
    const longer = (old: Uint8Array<ArrayBuffer>) => {
      const next = new Uint8Array(count);
      next.set(old);
      return next;
    };
    [asleep, whole] = [longer(asleep), longer(whole)];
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
    /** Says where a strand should be. It gets there on its springs. */
    lay(slot: number, path: Path) {
      asleep[slot] = 0;
      for (let k = 0, j = slot * K * FOUR; k < K * 3; k += 3, j += FOUR) {
        goal[j] = path[k] as number;
        goal[j + 1] = path[k + 1] as number;
        goal[j + 2] = path[k + 2] as number;
      }
    },
    /** A strand of which only the free end and the way to it count. It is there at once, and stays. */
    hang(slot: number, before: Point, end: Point) {
      const from = slot * K * FOUR;
      const last = from + (K - 1) * FOUR;
      for (let j = from; j <= last; j += FOUR) {
        const at = j < last ? before : end;
        for (let axis = 0; axis < 3; axis++) goal[j + axis] = now[j + axis] = at[axis] as number;
      }
      speed.fill(0, from, last + FOUR);
      asleep[slot] = 1;
    },
    /** Moves a strand as far as the place where it should be has moved. What else pulls at it stays with its springs. */
    carry(slot: number, path: Path) {
      for (let point = 0; point < K * 3; point++) {
        const i = (slot * K + Math.floor(point / 3)) * FOUR + (point % 3);
        const to = path[point] as number;
        now[i] = (now[i] as number) + to - (goal[i] as number);
        goal[i] = to;
      }
    },
    /** Says how far along a longer yarn every point of a strand is, for its twist. */
    measure(slot: number, along: ArrayLike<number>) {
      for (let k = 0; k < K; k++) {
        const i = (slot * K + k) * FOUR + 3;
        now[i] = along[k] as number;
        goal[i] = now[i] as number;
      }
    },
    /** Puts a strand, or all of them, where it is heading. There it stays until something moves it. */
    settle(slot?: number) {
      const [from, to] = slot === undefined ? [0, size] : [slot, slot + 1];
      now.set(goal.subarray(from * K * FOUR, to * K * FOUR), from * K * FOUR);
      speed.fill(0, from * K * FOUR, to * K * FOUR);
      asleep.fill(1, from, to);
    },
    /** Moves everything by one frame. False once nothing moves any more. */
    step(seconds: number): boolean {
      const h = seconds / 2;
      let most = 0;
      for (let slot = 0; slot < size; slot++) {
        if (asleep[slot]) continue;
        // The free end of a thread leads. The long yarn has none here, so it moves as one.
        let own = 0;
        for (let point = 0; point < K * 2; point++) {
          const k = point % K;
          const j = (slot * K + k) * FOUR;
          if (!k) own = 0;
          const pull = whole[slot] ? 110 : 70 + (90 * k) / (K - 1);
          const drag = 1.55 * Math.sqrt(pull);
          for (let axis = 0; axis < 3; axis++) {
            const i = j + axis;
            const at = now[i] as number;
            const gap = (goal[i] as number) - at;
            const next = (speed[i] as number) + (pull * gap - drag * (speed[i] as number)) * h;
            speed[i] = next;
            now[i] = at + next * h;
            const moving = Math.abs(next) + Math.abs(gap);
            if (moving > own) own = moving;
          }
        }
        if (own > most) most = own;
        if (own < 0.05) asleep[slot] = 1;
      }
      return most > 0.4;
    },
    /** Sends a wave along a yarn of several strands, for a tug at its end. */
    pluck(slots: number[], push: number) {
      const last = slots.length * (K - 1);
      for (const [part, slot] of slots.entries()) {
        asleep[slot] = 0;
        if (slots.length > 1) whole[slot] = 1;
        for (let k = 0; k < K; k++) {
          const share = (part * (K - 1) + k) / last / (slots.length > 1 ? 0.82 : 1);
          const j = (slot * K + k) * FOUR + 1;
          if (share < 1) speed[j] = (speed[j] as number) - push * Math.sin(share * Math.PI * 2);
        }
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
    /** Which way yarn runs at the drop on this strand, towards its free end. */
    heading(slot: number): [number, number] {
      const j = (slot * K + K - 1) * FOUR;
      const x = (now[j - FOUR] as number) - (now[j] as number);
      const y = (now[j - FOUR + 1] as number) - (now[j + 1] as number);
      const long = Math.sqrt(x * x + y * y);
      return long < 0.01 ? [1, 0] : [x / long, y / long];
    },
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
