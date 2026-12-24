import type { Lens, Phase } from './types.ts';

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
