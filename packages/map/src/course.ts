import { add, type V3 } from './vec.ts';
import { YARN } from './wind.ts';

/** A smooth line through points, as `many` steps of the same length: x, y, z, and how much yarn lies before it. */
export function smooth(points: V3[], many: number): [number, number, number, number][] {
  const last = points.length - 1;
  const get = (i: number) => points[Math.max(0, Math.min(last, i))] as V3;
  const fine: V3[] = [];
  for (let i = 0; i < last; i++) {
    const [a, b, c, d] = [get(i - 1), get(i), get(i + 1), get(i + 2)];
    for (let k = 0; k < 12; k++) {
      const t = k / 12;
      const one = (x: 0 | 1 | 2) =>
        0.5 *
        (2 * b[x] +
          (c[x] - a[x]) * t +
          (2 * a[x] - 5 * b[x] + 4 * c[x] - d[x]) * t * t +
          (3 * b[x] - a[x] - 3 * c[x] + d[x]) * t * t * t);
      fine.push([one(0), one(1), one(2)]);
    }
  }
  fine.push(get(last));
  const long = [0];
  for (let i = 1; i < fine.length; i++)
    long.push((long[i - 1] as number) + Math.hypot(...add(fine[i] as V3, fine[i - 1] as V3, -1)));
  const all = long.at(-1) as number;
  let j = 0;
  return Array.from({ length: many }, (_, i) => {
    const m = (all * i) / (many - 1);
    while (j < fine.length - 2 && (long[j + 1] as number) < m) j++;
    const [from, to] = [long[j] as number, long[j + 1] ?? all];
    const [p, q] = [fine[j] as V3, (fine[j + 1] ?? fine[j]) as V3];
    const t = Math.min(1, (m - from) / (to - from || 1));
    return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t, m / YARN];
  });
}
