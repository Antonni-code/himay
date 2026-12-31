import type { Ball } from './ball.ts';
import { point, route } from './cord.ts';
import { smooth } from './course.ts';
import type { Eye } from './eye.ts';
import type { Hand } from './push.ts';
import { ease, mix, soft, type V3 } from './vec.ts';

/** Points that it is made of. */
const LINKS = 26;
/** Seconds until it is laid out, and until it is wound up again. */
const [OUT, IN] = [1.1, 0.5];

type Place = {
  /** Where it goes on the screen, from out of sight to the ball. Null while it has no business on the table. */
  way: [x: number, y: number][] | null;
  eye: Eye;
  ball: Ball;
  hand: Hand | null;
};

/**
 * The loose end of the big ball. It runs off the table under the glass that one writes or reads on, so that this has
 * something to look through at. Before a page is taken apart it is wound up, and afterwards it comes back.
 */
export function createTail() {
  let home: V3[] | null = null;
  let known = '';
  let out = 0;
  /** How far each point of it has been pushed aside. */
  let off = Array.from({ length: LINKS }, () => [0, 0] as [number, number]);
  let points: V3[] | null = null;

  return {
    points: () => points,
    /** Somebody types on the glass over it. */
    tug(much: number) {
      off = off.map(([x, y], n) => [
        x,
        y + much * 0.34 * Math.sin(n * 0.9) * Math.sin((n / LINKS) * Math.PI),
      ]);
    },
    /** Lets `dt` seconds pass, or lies there at once when that is null. False once it lies still. */
    step(dt: number | null, { way, eye, ball, hand }: Place): boolean {
      const key = JSON.stringify(way);
      // It lies on the table. Only when it has another way to go it is laid out anew.
      if (way && (key !== known || !home)) {
        if (known && out > 0.02 && dt !== null) way = null;
        else {
          home = smooth(
            way.map(([x, y]) => eye.hit(x, y)),
            LINKS,
          ).map(([x, y]): V3 => [x, y, 0]);
          known = key;
        }
      }
      const goal = way ? 1 : 0;
      out = dt === null ? goal : Math.max(0, Math.min(1, out + (goal ? dt / OUT : -dt / IN)));
      let most = 0;
      if (dt !== null) {
        const back = Math.exp(-dt * 2.4);
        off = off.map(([x, y], n) => {
          const [ax, ay] = off[n - 1] ?? [0, 0];
          const [bx, by] = off[n + 1] ?? [0, 0];
          let nx = mix(x, (ax + bx) / 2, ease(9, dt)) * back;
          let ny = mix(y, (ay + by) / 2, ease(9, dt)) * back;
          const at = home?.[n];
          const near = hand && at ? 1 - Math.hypot(at[0] + x - hand.x, at[1] + y - hand.y) / 3.4 : 0;
          if (hand && near > 0) {
            nx += hand.vx * dt * 0.32 * near;
            ny += hand.vy * dt * 0.32 * near;
          }
          most = Math.max(most, Math.abs(nx), Math.abs(ny));
          return [nx, ny];
        });
      }
      if (!home || out < 0.02) {
        points = null;
        return out !== goal;
      }
      // It is paid out from the ball: the end that is off the table comes last.
      const share = soft(0, 1, out);
      const lies = home.map(([x, y], n): V3 => [x + (off[n]?.[0] ?? 0), y + (off[n]?.[1] ?? 0), 0]);
      lies[LINKS - 1] = [ball.x, ball.y, 0];
      const from = (1 - share) * (LINKS - 1);
      const cord = Array.from({ length: LINKS }, (_, n) => {
        const at = from + (n / (LINKS - 1)) * (LINKS - 1 - from);
        const [p, q] = [lies[Math.floor(at)] as V3, lies[Math.min(LINKS - 1, Math.ceil(at))] as V3];
        return point(mix(p[0], q[0], at % 1), mix(p[1], q[1], at % 1));
      });
      points = route(cord, null, { x: ball.x, y: ball.y, r: ball.r, z: ball.r + ball.up * 1.1 }, -1, 0);
      return out !== goal || most > 0.02;
    },
  };
}
export type Tail = ReturnType<typeof createTail>;
