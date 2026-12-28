import { createDepth, type Depth } from './depth.ts';
import type { Pane } from './panes.ts';

/** Seconds until the next try. A browser that saw a graphics driver crash refuses for two minutes, so the last one is later. */
const AGAIN = [0.3, 2, 6, 20, 60, 130];
/** Seconds until a computer that was too slow gets its one other chance. It may have less to do by then. */
const LATER = 60;
/** Seconds after which a drawing that worked has shown that it can. */
const PROVEN = 30;

type Hooks = { fixed: boolean; changed: (deep: boolean) => void };

/**
 * Keeps the drawing in space alive. A graphics card can drop it at any time: another program needs the memory, the driver
 * starts again, a laptop wakes up. Then the flat drawing steps in, and this one is built anew on a canvas of its own.
 */
export function createSpace(host: HTMLElement, { fixed, changed }: Hooks) {
  let depth: Depth | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let [tries, slow, began, over] = [0, 0, 0, false];
  let size: [number, number, number] | null = null;
  let panes: Pane[] = [];
  let solid = false;

  /** A moment later: whoever makes this does not hold it yet, and a picture may be half drawn. */
  const tell = () => queueMicrotask(() => over || changed(depth !== null));
  const open = () => {
    clearTimeout(timer);
    timer = undefined;
    if (depth || over) return;
    const canvas = document.createElement('canvas');
    const made = createDepth(canvas, { onLost: lost, fixed });
    if (!made) return later();
    host.replaceChildren(canvas);
    depth = made;
    began = performance.now();
    if (size) made.resize(...size);
    made.panes(panes);
    made.solid(solid);
    tell();
  };
  const later = () => {
    const wait = slow > 1 ? undefined : slow ? LATER : AGAIN[tries++];
    if (wait !== undefined && !over) timer = setTimeout(open, wait * 1000);
  };
  const lost = (tooSlow: boolean) => {
    if (!depth) return;
    depth.stop();
    depth = null;
    host.replaceChildren();
    if ((performance.now() - began) / 1000 > PROVEN) tries = 0;
    if (tooSlow) slow++;
    tell();
    later();
  };
  /** Somebody comes back to the page: a good moment, also when all tries were used up. */
  const back = () => {
    if (!document.hidden && !depth && !slow) open();
  };
  addEventListener('focus', back);
  document.addEventListener('visibilitychange', back);
  open();
  if (!depth) tell();

  return {
    now: () => depth,
    resize(w: number, h: number, ratio: number) {
      size = [w, h, ratio];
      depth?.resize(w, h, ratio);
    },
    panes(next: Pane[]) {
      panes = next;
      depth?.panes(next);
    },
    solid(on: boolean) {
      solid = on;
      depth?.solid(on);
    },
    stop() {
      over = true;
      clearTimeout(timer);
      removeEventListener('focus', back);
      document.removeEventListener('visibilitychange', back);
      depth?.stop();
      depth = null;
      host.replaceChildren();
    },
  };
}

export type Space = ReturnType<typeof createSpace>;
