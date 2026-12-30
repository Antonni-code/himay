import type { Lens, Phase } from './types.ts';

export type ViewState = {
  phase: Phase;
  time: number;
  lens: Lens;
  /** Marks that something is said about. Null when nothing is singled out. */
  hot: Set<string> | null;
  /** The mark that is open, the one that has the keyboard, and the company that is open. */
  selected: string | null;
  focused: string | null;
  owner: string | null;
  /** The name of the site. */
  host: string;
  still: boolean;
};

export const START: ViewState = {
  phase: 'empty',
  time: 0,
  lens: null,
  hot: null,
  selected: null,
  focused: null,
  owner: null,
  host: '',
  still: false,
};

/** What a hand finds on the table: a pin, which is a file, or a ball, which is a company. */
export type Found = { file: string } | { owner: string } | null;

/** The file that somebody points at, and where its name can stand. */
export type Tag = { id: string; x: number; y: number };

export type Options = {
  /** Holds the canvas for the graphics card. Without it, or without WebGL2, everything is drawn flat on the other one. */
  deep?: HTMLElement;
  /** Keeps the full quality, however slow. */
  fixed?: boolean;
  /** Whenever the drawing with the graphics card comes or goes. */
  onSpace?: (deep: boolean) => void;
  onTag?: (tag: Tag | null) => void;
  /** The first picture is there. */
  onReady?: () => void;
};
