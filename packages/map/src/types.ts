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

/** What gets a pin: one request, or the small ones of one owner together. */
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
export type Box = {
  w: number;
  h: number;
  l: number;
  r: number;
  t: number;
  b: number;
  /** How much further balls may lie on each side, because there the table can be seen through glass. */
  under?: { l: number; r: number; t: number; b: number };
  /** Where the large words of the first picture stand, beside the ball. */
  words?: { l: number; r: number; t: number; b: number };
  /** Where the loose end of the big ball runs, from out of sight to the ball. */
  tail?: [x: number, y: number][];
};

export type Phase = 'empty' | 'scanning' | 'done' | 'partial' | 'failed' | 'refused';
export type Lens = 'slow' | 'calls' | 'leaks' | null;

/** What the table, its words and its yarn are coloured in. */
export type Colours = {
  table: string;
  /** Printed on the table. */
  type: string;
  /** The site's own yarn. */
  wool: string;
  leak: string;
  /** What is written on the milky glass of shared pictures. */
  ink: string;
  mute: string;
  /** Red that can be read on glass. The one of the yarn is too light for small words. */
  warn: string;
  sans: string;
  dyes: string[];
  /** What the table turns into in front of a ball of each dye. */
  tables: string[];
  /** The lamp over the table is turned down. */
  dark: boolean;
};

/** Nothing was taken apart, so the ball stays whole. */
export const isWhole = (phase: Phase): boolean =>
  phase === 'empty' || phase === 'failed' || phase === 'refused';

export type Rgb = [number, number, number];

/** A colour as the browser writes it, in linear light. */
export function linear(colour: string): Rgb {
  const hex = /^#(..)(..)(..)$/.exec(colour);
  const parts = hex
    ? hex.slice(1).map((part) => Number.parseInt(part, 16) / 255)
    : (colour.match(/[\d.]+/g) ?? []).slice(0, 3).map((part) => Number(part) / 255);
  const [r = 0, g = 0, b = 0] = parts.map((part) => part ** 2.2);
  return [r, g, b];
}

/** A dye as wool takes it. In the folds of a ball a dark one would turn black, so it is spun a little lighter. */
export function spunIn(colour: string): Rgb {
  const tone = linear(colour);
  const much = tone[0] * 0.3 + tone[1] * 0.55 + tone[2] * 0.15;
  const by = Math.max(1, (0.15 / much) ** 0.75);
  return tone.map((v) => Math.min(1, v * by)) as Rgb;
}
