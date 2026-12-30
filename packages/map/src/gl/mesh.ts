import { rnd, TAU } from '../vec.ts';

export type Mesh = { buffer: WebGLBuffer; count: number; part: number };

const store = (gl: WebGL2RenderingContext, data: number[], part: number): Mesh => {
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  return { buffer, count: data.length / part, part };
};
const corners = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 0],
  [1, 1],
  [0, 1],
] as const;

/** A sheet of a by b squares, to be bent into a tube. */
export function patch(gl: WebGL2RenderingContext, a: number, b: number): Mesh {
  const all: number[] = [];
  for (let i = 0; i < a; i++)
    for (let j = 0; j < b; j++) for (const [x, y] of corners) all.push((i + x) / a, (j + y) / b);
  return store(gl, all, 2);
}

/** Loose fibres: where along the yarn each one stands, on which side, how long, and its number. */
export function hairs(gl: WebGL2RenderingContext, many: number): Mesh {
  const all: number[] = [];
  for (let n = 0; n < many; n++) {
    const hair = [rnd(n * 3.7 + 1), rnd(n * 5.3 + 2), 0.5 + 1.7 * rnd(n * 1.9 + 3) ** 2, n + 1];
    for (let i = 0; i < 4; i++) for (const [x, y] of corners) all.push((i + x) / 4, y * 2 - 1, ...hair);
  }
  return store(gl, all, 6);
}

/** The head of a pin. */
export function globe(gl: WebGL2RenderingContext, a = 20, b = 12): Mesh {
  const all: number[] = [];
  for (let i = 0; i < a; i++)
    for (let j = 0; j < b; j++)
      for (const [x, y] of corners) {
        const [t, u] = [((i + x) / a) * TAU, ((j + y) / b) * Math.PI];
        all.push(Math.cos(t) * Math.sin(u), Math.sin(t) * Math.sin(u), Math.cos(u));
      }
  return store(gl, all, 3);
}
