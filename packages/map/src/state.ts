import type { Lens, Mark, Phase } from './types.ts';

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
