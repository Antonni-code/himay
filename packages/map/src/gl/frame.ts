import type { Camera } from '../camera.ts';
import type { Strands } from '../strands.ts';

export type Rgb = [number, number, number];
type Point3 = readonly [number, number, number];
export type Frame = {
  strands: Strands;
  camera: Camera;
  ball: number;
  /** Where the ball is, and how high the table is. */
  core: Point3;
  ground: number;
  /** The bands of the ball, three times four numbers each, and what is gone of the outermost. */
  wool: { bands: Float32Array; front: readonly [number, number]; wide: number; rolled: number };
  /** The first strand of the one long yarn, how many it has, and how far it has run. */
  rope: Point3;
  thick: number;
  /** The finger on the ball, in radii from its middle, and how deep it goes. */
  touch: Point3;
  clock: number;
  /** Pixels from the ball to the light that runs over everything. */
  wave: number;
  threads: { data: Float32Array; count: number };
  beads: { data: Float32Array; count: number };
  /** Middle and half size of every pane, then its corner, accent and presence. */
  panes: { shape: Float32Array; stuff: Float32Array; count: number };
  pointer: readonly [number, number];
  tones: { paper: Rgb; pane: Rgb; accent: Rgb; leak: Rgb; yarns: Rgb[]; dark: boolean };
  /** 1 for people who asked for less transparency. */
  solid: number;
};
