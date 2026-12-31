import { TAU } from '../vec.ts';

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
