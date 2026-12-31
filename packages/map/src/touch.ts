import type { Ball } from './ball.ts';
import { clamp, ease, mix, norm, type V3 } from './vec.ts';

/** How soon yarn parts under a pointer, sinks in under a finger, and closes again. */
const [PARTS, SINKS, CLOSES] = [9, 13, 5];

/**
 * A finger on a ball: the windings go apart where it is, and a press sinks into them. Yarn is soft, it never bounces.
 * `at` is where it touches, as seen from the middle of the ball. Says if something still moves.
 */
export function touch(ball: Ball, at: V3 | null, pressed: boolean, dt: number | null): boolean {
  const [near, deep] = [at ? 1 : 0, at && pressed ? 1 : 0];
  if (dt === null) {
    Object.assign(ball, { parted: near, sunk: 0, tip: at ?? ball.tip });
    return false;
  }
  if (at) {
    // It glides to where the finger is. One that comes back to a closed ball starts there.
    const much = ball.parted < 0.03 ? 1 : ease(24, dt);
    ball.tip = norm(ball.tip.map((v, n) => mix(v, at[n] as number, much)) as V3);
  }
  ball.parted = mix(ball.parted, near, ease(near ? PARTS : CLOSES, dt));
  ball.sunk = mix(ball.sunk, deep, ease(deep ? SINKS : CLOSES, dt));
  if (Math.abs(ball.parted - near) < 0.004) ball.parted = near;
  if (Math.abs(ball.sunk - deep) < 0.004) ball.sunk = deep;
  return ball.parted !== near || ball.sunk !== deep;
}

/**
 * How far the windings of each band go apart under a finger. `at` says which winding of a band is there, counted from its
 * middle, the outermost band first. The deeper one lies, the less it gives way, and one beside the finger hardly does.
 */
export function apart(parted: number, at: readonly number[], threads: readonly number[]): number[] {
  let over = 0;
  return at.map((to, n) => {
    const on = clamp(((threads[n] as number) / 2 - Math.abs(to) + 2.5) / 3, 0, 1);
    const much = on * on * (3 - 2 * on);
    const wide = parted * much * Math.max(0, 2.1 - 0.42 * over);
    over += much;
    return wide;
  });
}

/** Where a line of sight meets a ball, or comes closest to it. */
export function meets(ball: Ball, from: V3, way: V3): V3 {
  const [x, y, z] = [from[0] - ball.x, from[1] - ball.y, from[2] - ball.r - ball.up * 1.1];
  const along = x * way[0] + y * way[1] + z * way[2];
  const back = Math.sqrt(clamp(along * along - (x * x + y * y + z * z - ball.r * ball.r), 0, 1e9));
  const t = -along - back;
  return norm([x + way[0] * t, y + way[1] * t, z + way[2] * t]);
}
