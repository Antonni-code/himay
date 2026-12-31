import type { Ball } from './ball.ts';
import { smooth } from './course.ts';
import { drape, long, part, type Ring } from './drape.ts';
import type { Eye } from './eye.ts';
import type { Hand } from './push.ts';
import { type Axes, ease, mix, soft, turn, turned, type V3 } from './vec.ts';
import { YARN } from './wind.ts';

/** Points that lie on the table. */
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
/** Its points from its end to the ball, the winding it goes on in there, and how far it has run along itself. */
export type Loose = { points: V3[]; ring: Ring; slide: number };

/**
 * The loose end of the big ball. It runs off the table under the glass that one writes or reads on, so that this has
 * something to look through at. When the ball turns it runs onto it or off it. Before a page is taken apart it is wound
 * up, and afterwards it comes back.
 */
export function createTail() {
  let home: V3[] | null = null;
  let known = '';
  let [out, slide, length] = [0, 0, 0];
  let seen: Axes | null = null;
  /** How far each point of it has been pushed aside. */
  let off = Array.from({ length: LINKS }, () => [0, 0] as [number, number]);
  let loose: Loose | null = null;

  /** It gives way to a hand, straightens again and comes to rest. Says how far off it still is. */
  const sway = (dt: number, hand: Hand | null) => {
    let most = 0;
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
    return most;
  };

  return {
    now: () => loose,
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
          const on = way.map(([x, y]) => eye.hit(x, y));
          home = smooth(on, LINKS).map(([x, y]): V3 => [x, y, 0]);
          known = key;
        }
      }
      const goal = way ? 1 : 0;
      out = dt === null ? goal : Math.max(0, Math.min(1, out + (goal ? dt / OUT : -dt / IN)));
      const most = dt === null ? 0 : sway(dt, hand);
      if (!home || out < 0.02) {
        [loose, seen, length] = [null, null, 0];
        return out !== goal;
      }
      const lies = home.map(([x, y], n): V3 => [x + (off[n]?.[0] ?? 0), y + (off[n]?.[1] ?? 0), 0]);
      const { way: all, ring } = drape(lies, ball, eye.at);
      if (seen) slide -= (turned(seen, ball.axes, ring.pole) * ball.r) / YARN / 2;
      const share = soft(0, 1, out);
      const points = part(all, share);
      // Whatever is let out or wound up turns the ball.
      const now = long(points);
      if (seen && out !== goal) ball.axes = turn(ball.axes, ring.pole, (length - now) / ball.r);
      length = now;
      seen = ball.axes;
      ring.ran = now / YARN / 2 - ring.past + slide;
      loose = { points, ring, slide };
      return out !== goal || most > 0.02;
    },
  };
}
export type Tail = ReturnType<typeof createTail>;
