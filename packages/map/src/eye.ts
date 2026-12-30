import type { Box } from './types.ts';
import { add, clamp, cross, dot, mix, norm, type V3 } from './vec.ts';

/** Half of the angle that the free part of the picture is high. */
const HALF = Math.tan(0.25);
const [NEAR, FAR] = [4, 1400];

export type Place = {
  /** The point of the table that is looked at. */
  aim: V3;
  /** How far the head is bent: 0 looks straight down. */
  lean: number;
  far: number;
};

/** Looks at the table so that `aim` lies in the middle of what no panel covers. */
export function createEye({ aim, lean, far }: Place, box: Box) {
  const at = add(aim, [0, -Math.sin(lean) * far, Math.cos(lean) * far]);
  const z = norm(add(at, aim, -1));
  const x = norm(cross([0, 1, 0.2], z));
  const y = cross(z, x);
  const [high, wide] = [box.h - box.t - box.b, box.w - box.l - box.r];
  const [cx, cy, long] = [box.l + wide / 2, box.t + high / 2, high / 2 / HALF];
  const [px, py] = [(2 * long) / box.w, (2 * long) / box.h];
  const [ox, oy] = [1 - (2 * cx) / box.w, (2 * cy) / box.h - 1];
  const [zz, zw] = [(FAR + NEAR) / (NEAR - FAR), (2 * FAR * NEAR) / (NEAR - FAR)];
  const row = (axis: V3): number[] => [...axis, -dot(axis, at)];
  const [X, Y, Z] = [row(x), row(y), row(z)];
  const vp = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    const [a, b, d] = [X[c] as number, Y[c] as number, Z[c] as number];
    vp.set([px * a + ox * d, py * b + oy * d, zz * d + (c === 3 ? zw : 0), -d], c * 4);
  }
  return {
    at,
    vp,
    far,
    /** Where something is on the screen, and how many pixels one step in the room is there. */
    see(q: V3): V3 {
      const v = add(q, at, -1);
      const deep = Math.max(0.01, -dot(v, z));
      return [cx + (dot(v, x) / deep) * long, cy - (dot(v, y) / deep) * long, long / deep];
    },
    /** What lies under a pixel, `up` above the table. */
    hit(sx: number, sy: number, up = 0): V3 {
      const ahead: V3 = [-z[0], -z[1], -z[2]];
      const way = add(add(ahead, x, (sx - cx) / long), y, (cy - sy) / long);
      return add(at, way, (up - at[2]) / way[2]);
    },
  };
}
export type Eye = ReturnType<typeof createEye>;

/** Part of the way from one place to look from to another. */
export const between = (a: Place, b: Place, t: number): Place => ({
  aim: [mix(a.aim[0], b.aim[0], t), mix(a.aim[1], b.aim[1], t), mix(a.aim[2], b.aim[2], t)],
  lean: mix(a.lean, b.lean, t),
  far: a.far * (b.far / a.far) ** clamp(t),
});
