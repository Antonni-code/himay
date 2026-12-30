import type { LayoutInput } from './layout.ts';
import type { Away } from './panes.ts';
import type { Tag } from './rings.ts';
import type { Scene } from './scene.ts';
import type { Lens, Mark, Phase, Placed } from './types.ts';

export type Options = {
  solve: (input: LayoutInput) => Promise<Placed>;
  tag: Tag;
  /** Starts one more thread, to help with drawing the ball flat. */
  help?: () => Worker;
  /** Holds the canvas that is drawn on in space. Without it, or without WebGL2, everything is drawn flat on the first one. */
  deep?: HTMLElement;
  /** Keeps the full quality, however slow. */
  fixed?: boolean;
  /** Whenever the drawing in space comes or goes. */
  onSpace?: (deep: boolean) => void;
  /** Where the glass is, after every picture, for words that travel on it. */
  onFlow?: (away: Map<string, Away>) => void;
};

export type ViewState = {
  phase: Phase;
  time: number;
  lens: Lens;
  hot: Set<string> | null;
  selected: string | null;
  focused: string | null;
  still: boolean;
};

export const START: ViewState = {
  phase: 'empty',
  time: 0,
  lens: null,
  hot: null,
  selected: null,
  focused: null,
  still: false,
};

/** Dots travel only while someone looks at leaks or the scan is running, so an idle page costs nothing. */
export const travels = ({ still, lens, phase }: ViewState, marks: Mark[], reach: number): boolean =>
  !still &&
  (lens === 'leaks' || phase === 'scanning') &&
  marks.some((mark) => mark.leak === 'confirmed' && !mark.self && mark.start <= reach);

/** The file for which it is shown who asked for it: the one that is looked at. */
export const aboutOf = ({ lens, focused, selected }: ViewState, hover: string | null): string | null =>
  (lens === 'calls' && (hover ?? focused)) || selected;

/** The owner of the file that the sheet over a drop speaks of right now. */
export function toldOf(scene: Scene, { focused, selected }: ViewState, hover: string | null): string | null {
  const id = hover ?? focused;
  const at = id === null || id === selected ? undefined : scene.at(id);
  return at === undefined ? null : (scene.marks()[at]?.owner ?? null);
}
