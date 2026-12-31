import { smooth } from '../course.ts';
import type { Pin } from '../pins.ts';
import type { Rgb } from '../types.ts';
import type { V3 } from '../vec.ts';
import { BALL_CAST, BALL_FRAGMENT, BALL_VERTEX } from './ball.ts';
import type { Engine } from './engine.ts';
import { globe, patch } from './mesh.ts';
import { program } from './program.ts';
import type { Kind } from './scene.ts';
import { STRAND_FRAGMENT, STRAND_VERTEX } from './strand.ts';
import { NOTHING, THREAD_CAST } from './yarn.ts';

/** Points of one loose yarn, and how many pieces of it are drawn. */
const FINE = 256;
export const PIECES = 64;

/** A ball of yarn is a flat square: everything on it is worked out where it is seen. */
export function createWool({ gl }: Engine): Kind {
  const square = patch(gl, 1, 1);
  return {
    lit: program(gl, BALL_VERTEX, BALL_FRAGMENT),
    dark: program(gl, BALL_CAST, NOTHING),
    down: program(gl, BALL_VERTEX, BALL_FRAGMENT, '#define LOOSE\n'),
    hairs: square,
    meshes: [square, square, globe(gl, 32, 20)],
  };
}

/** Holds the course of every loose yarn, one in each row. */
export function createThreads(engine: Engine, rows: number) {
  const { gl } = engine;
  const texture = gl.createTexture();
  const data = new Float32Array(FINE * rows * 4);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, FINE, rows, 0, gl.RGBA, gl.FLOAT, null);
  for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
    gl.texParameteri(gl.TEXTURE_2D, key, gl.NEAREST);
  const [band, tube] = [patch(gl, 6, 1), patch(gl, 3, 5)];
  const kind: Kind = {
    lit: program(gl, STRAND_VERTEX, STRAND_FRAGMENT),
    dark: program(gl, THREAD_CAST, NOTHING),
    down: program(gl, STRAND_VERTEX, STRAND_FRAGMENT, '#define LOOSE\n'),
    hairs: band,
    meshes: [band, patch(gl, 3, 1), tube],
  };
  return {
    texture,
    rows,
    kind,
    lay(row: number, points: V3[]) {
      const way = smooth(points, FINE);
      for (let i = 0; i < FINE; i++) data.set(way[i] as number[], (row * FINE + i) * 4);
    },
    send(used: number) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, FINE, Math.max(1, used), gl.RGBA, gl.FLOAT, data);
    },
  };
}

/** Pins: needles of steel with heads of glass. */
export function createPins(engine: Engine) {
  const { gl } = engine;
  const buffer = gl.createBuffer();
  const bind = (from: number) => engine.each(buffer, 3, from);
  return {
    heads: engine.pin(true, bind),
    needles: engine.pin(false, bind),
    send(pins: Pin[], tint: (pin: Pin) => { colour: Rgb; dim: number }) {
      const data = new Float32Array(pins.length * 12);
      for (const [n, pin] of pins.entries()) {
        const { colour, dim } = tint(pin);
        data.set([...pin.foot, pin.r * 0.13, ...pin.head, pin.r, ...colour, dim], n * 12);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    },
  };
}
