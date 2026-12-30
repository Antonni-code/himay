import { type Ball, LAYERS } from './ball.ts';
import type { Camera } from './camera.ts';
import type { Point } from './vector.ts';

/** Three times four numbers: the pole and how far off it lies, the beginning and its threads, its number, its height and its yarn. */
const ROW = 12;

/** What the graphics card has to know about the ball, seen from where the camera is. */
export function createSkin() {
  const bands = new Float32Array(LAYERS * ROW);
  return {
    pack(ball: Ball, camera: Camera) {
      const [yaw, pitch] = camera.angles();
      const [cy, sy, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
      const see = ([x, y, z]: Point): Point => {
        const far = z * cy - x * sy;
        return [x * cy + z * sy, y * cp - far * sp, y * sp + far * cp];
      };
      const { part, begin } = ball.front();
      const layers = ball.layers();
      const gone = Math.abs(part);
      layers.forEach(({ index, u, pole, lean, threads, yarn }, n) => {
        // What comes to light rises a little, until it is the outermost band itself.
        const deep = n ? 1 - Math.exp((gone - n) * 0.4) : 0;
        const hash = ((index % 97) + 97) % 97;
        bands.set(
          [...see(pole), lean, ...see(u), threads, hash, 1 - deep * ball.wide() * 0.5, yarn, 0],
          n * ROW,
        );
      });
      return {
        bands,
        front: [begin, part] as const,
        wide: ball.wide(),
        rolled: ball.rolled(),
      };
    },
  };
}
