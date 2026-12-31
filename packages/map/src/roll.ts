import type { Ball } from './ball.ts';
import { clamp, ease, mix, soft, turn } from './vec.ts';

/** Seconds that a ball goes on turning by itself after somebody was last there. */
const IDLE = 7;
/** How soon a ball comes to rest that a pointer has stroked, one that a hand has let go, and one under a finger. */
export const [STROKED, THROWN, PRESSED] = [3, 1.15, 9];

/**
 * How the ball that lies in front of somebody turns. It follows a finger exactly, rolls on when it is thrown, and turns
 * slowly by itself while somebody is there. It comes to rest, and never swings back.
 */
export function createRoll() {
  /** Radians that it still has to follow, and how fast it turns, both to the right and up. */
  let [dueX, dueY, vx, vy] = [0, 0, 0, 0];
  let [brake, idle, life, time] = [STROKED, 0, 0, 0];

  return {
    by(x: number, y: number, stops: number) {
      [dueX, dueY, brake] = [dueX + x, dueY + y, stops];
    },
    /** Somebody is there. */
    stay() {
      idle = 0;
    },
    /** How far it has rolled out of its place because of that. */
    lean(): [number, number] {
      const speed = Math.hypot(vx, vy);
      const far = speed < 0.02 ? 0 : (0.9 * (1 - Math.exp(-speed * 0.45))) / speed;
      return [vx * far, vy * far];
    },
    /** Lets `dt` seconds pass. False once it lies still. */
    step(ball: Ball | undefined, dt: number, { alone, pressed }: { alone: boolean; pressed: boolean }) {
      if (alone) idle += dt;
      const lives = alone && idle < IDLE ? 1 : 0;
      life = mix(life, lives, ease(lives ? 1.6 : 0.9, dt));
      if (life < 0.01 && !lives) life = 0;
      if (!ball) return false;
      if (alone && life) {
        time += dt * life;
        const axis = [0.5 * Math.sin(time * 0.31), 0.35 + 0.3 * Math.cos(time * 0.23), 1] as const;
        ball.axes = turn(ball.axes, [...axis], dt * 0.2 * soft(0, 1, life));
      }
      const much = ease(30, dt);
      const [x, y] = [dueX * much, dueY * much];
      [dueX, dueY] = [dueX - x, dueY - y];
      if (Math.hypot(x, y) > 2e-4) {
        const follow = ease(16, dt);
        [vx, vy] = [mix(vx, clamp(x / dt, -9, 9), follow), mix(vy, clamp(y / dt, -9, 9), follow)];
        ball.axes = turn(ball.axes, [-y, x, 0], Math.hypot(x, y));
        return true;
      }
      const speed = Math.hypot(vx, vy);
      if (speed < 0.015) {
        [vx, vy] = [0, 0];
        return life > 0;
      }
      ball.axes = turn(ball.axes, [-vy, vx, 0], speed * dt);
      const left = Math.exp(-dt * (pressed ? PRESSED : brake)) * (1 - Math.min(1, (0.05 * dt) / speed));
      [vx, vy] = [vx * left, vy * left];
      return true;
    },
  };
}
