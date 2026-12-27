import type { LayoutInput } from './layout.ts';
import type { Box, Mark, Placed } from './types.ts';

type Hooks = {
  box: () => Box;
  from: () => LayoutInput['from'];
  /** `jump` when the page changed its size: then nothing travels. */
  done: (marks: Mark[], placed: Placed, jump: boolean) => void;
};

/** Layouts run one at a time elsewhere. Only the newest wish is worked out next. */
export function createArranger(solve: (input: LayoutInput) => Promise<Placed>, { box, from, done }: Hooks) {
  let wanted: Mark[] = [];
  let [ticket, busy, more] = [0, false, false];

  async function again(jump: boolean) {
    if (busy) {
      more = true;
      return;
    }
    busy = true;
    const [mine, marks, start] = [ticket, wanted, from()];
    try {
      const placed = await solve({ marks, box: box(), ...(start && { from: start }) });
      if (mine === ticket) done(marks, placed, jump);
    } finally {
      busy = false;
      if (more) {
        more = false;
        void again(false);
      }
    }
  }

  return {
    want(marks: Mark[]) {
      wanted = marks;
      void again(false);
    },
    /** True while the newest wish is not on the map yet. */
    busy: () => busy,
    again: (jump: boolean) => void again(jump),
    /** What is being worked out now belongs to a page that is gone. */
    drop() {
      ticket++;
      more = busy;
    },
  };
}
