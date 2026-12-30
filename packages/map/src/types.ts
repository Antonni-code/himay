import type { Coil } from './coil.ts';
import type { Curl } from './curl.ts';

export type Leak = 'confirmed' | 'possible' | null;

/** One request, with only what the map and the list need. */
export type Item = {
  id: string;
  name: string;
  /** Masked, like every address we hold. */
  url: string;
  type: string;
  initiator: string | null;
  owner: string;
  /** False for a service that hides behind the site's own name. */
  self: boolean;
  bytes: number;
  start: number;
  end: number | null;
  failed: boolean;
  leak: Leak;
  /** Holds back the first paint, or is the largest thing on screen. */
  slow: boolean;
};

/** What is drawn: one request, or the small ones of one owner together. */
export type Mark = {
  id: string;
  owner: string;
  self: boolean;
  bytes: number;
  start: number;
  end: number | null;
  leak: Leak;
  members: string[];
  parent: string | null;
};

/** The canvas, and the edges that other things cover. */
export type Box = { w: number; h: number; l: number; r: number; t: number; b: number };

/** What belongs to one outside service. */
export type Bundle = {
  owner: string;
  /** The colour of its yarn, see `dye.ts`. */
  dye: number;
  /** The middle of its drops, and how far they reach from there. */
  x: number;
  y: number;
  reach: number;
  /** In the order in which they were asked for, and how far from the tip of their cord each one hangs. */
  marks: number[];
  places: number[];
  curl: Curl;
  side: 1 | -1;
  /** Where its name stands: to the left or right of its drops, over or under them. */
  label: 'left' | 'right' | 'over' | 'under';
};

export type Placed = {
  /** How large every mark is. */
  r: Float32Array;
  /** For the site's own marks: how far along the yarn each one hangs, from 0 to 1. */
  along: Float32Array;
  core: { x: number; y: number; r: number; ball: number; unit: number; coil: Coil };
  bundles: Bundle[];
};

export type Phase = 'empty' | 'scanning' | 'done' | 'partial' | 'failed' | 'refused';
export type Lens = 'slow' | 'calls' | 'leaks' | null;
export type Colours = Record<
  'bg' | 'ink' | 'mute' | 'acc' | 'leak' | 'yarn' | 'sheet' | 'sans' | 'mono',
  string
> & { dyes: string[] };

/** Nothing was taken apart, so the ball stays whole. */
export const isWhole = (phase: Phase): boolean =>
  phase === 'empty' || phase === 'failed' || phase === 'refused';

/** A steady number from 0 to 1 for a name, so the same request always sits in the same place. */
export function chance(name: string, salt = 0): number {
  let hash = 2166136261 ^ salt;
  for (let at = 0; at < name.length; at++) hash = Math.imul(hash ^ name.charCodeAt(at), 16777619);
  hash = Math.imul(hash ^ (hash >>> 15), 2246822507);
  return ((hash ^ (hash >>> 13)) >>> 0) / 4294967296;
}
