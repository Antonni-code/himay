import { type Ball, LAYERS } from './ball.ts';
import type { Camera } from './camera.ts';
import { LONG } from './fibres.ts';
import type { Point } from './vector.ts';

/**
 * Three times four numbers: the pole and how far off it lies, the beginning and its threads, then its number, its height, its
 * yarn and how much of that has gone by where it begins. The first row is the winding on top, which the loose yarn goes on in.
 */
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
      const ring = ball.ring();
      [ring, ...layers].slice(0, LAYERS).forEach(({ index, u, pole, lean, threads, yarn }, n) => {
        // What comes to light rises a little, until it is the outermost band itself.
        const deep = n ? 0.4 + 0.6 * (1 - Math.exp((gone - n + 1) * 0.4)) : 0;
        const hash = ((index % 97) + 97) % 97;
        bands.set(
          [
            ...see(pole),
            lean,
            ...see(u),
            threads,
            hash,
            1 - deep * ball.wide() * 0.5,
            yarn,
            n ? 0 : ring.ran % LONG,
          ],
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
