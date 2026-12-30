import type { Eye } from '../eye.ts';
import type { Rgb } from '../types.ts';
import { add, cross, dot, norm, type V3 } from '../vec.ts';
import type { Mesh } from './mesh.ts';
import type { Program, Values } from './program.ts';

export type Textures = [name: string, texture: WebGLTexture][];
/** Something of which there are many copies. `meshes` go from fine to coarse. */
export type Kind = {
  lit: Program;
  dark: Program;
  down?: Program;
  hairs?: Mesh;
  meshes: [Mesh, Mesh, Mesh];
  bind?: (from: number) => void;
};
export type Thing = {
  kind: Kind;
  values: Values;
  count: number;
  from?: number;
  /** Which mesh is fine enough for how large it is on the screen. */
  size: 0 | 1 | 2;
  hair?: boolean;
  textures?: Textures;
};
export type Light = { sun: V3; sunC: Rgb; sky: Rgb; floor: Rgb; soft: number; at: V3; wide: number };
export type Picture = {
  eye: Eye;
  light: Light;
  things: Thing[];
  paper: Rgb;
  /** The words on the table: where they are, how much of them is there, and their colour. */
  ink: { texture: WebGLTexture; area: number[]; on: number; colour: Rgb };
  focus: number;
  blur: number;
  gain: number;
  corner: number;
};

/** What the lamp sees: a view without perspective, straight down its rays. */
export function lampOf({ at, sun, wide }: Light): Float32Array {
  const from = add(at, sun, wide * 2);
  const x = norm(cross([0, 1, 0.001], sun));
  const y = cross(sun, x);
  const row = (axis: V3, by: number, off = 0) => [...axis.map((v) => v * by), -dot(axis, from) * by + off];
  const [X, Y, Z] = [row(x, 1 / wide), row(y, 1 / wide), row(sun, -2 / (wide * 4), -1)];
  return new Float32Array([0, 1, 2, 3].flatMap((c) => [X[c], Y[c], Z[c], c === 3 ? 1 : 0] as number[]));
}
