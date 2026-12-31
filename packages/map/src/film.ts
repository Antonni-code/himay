import { createDepth } from './depth.ts';
import { createFrost } from './flat/frost.ts';
import { createFlat } from './flat/painter.ts';
import { createGlass } from './glass.ts';
import { createPull } from './pull.ts';
import { createShow } from './show.ts';
import { createStory, ROUND, SCALE, SHAPES, type Shape, type Story } from './story.ts';
import type { Sight } from './table.ts';
import type { Colours, Mark } from './types.ts';
import { time as words } from './words.ts';

type Options = {
  shape: Shape;
  marks: Mark[];
  story: Story;
  colours: Colours;
  /** A second canvas for the graphics card. Without it the film is drawn flat. */
  deep?: HTMLCanvasElement;
  /** Uses the graphics card however long it takes. */
  fixed?: boolean;
};

/** Seconds of the whole ball at the start, and of the findings at the end. */
const BEFORE = 0.9;
const AFTER = 5;
/** Part of the time in between after which everything has been asked for. The last ones still have to come in. */
const ASKED = 0.72;
/** A computer that needs longer than this for a frame draws the film flat, or making it would take minutes. */
const SLOW = 160;

/**
 * The same table as on the screen, but told by a clock of its own. Every frame follows from the one before it, so a slow
 * computer makes the same video as a fast one.
 */
export function createFilm(
  canvas: HTMLCanvasElement,
  { shape, marks, story, colours, deep, fixed }: Options,
) {
  const { w, h } = SHAPES[shape];
  canvas.width = w * SCALE;
  canvas.height = h * SCALE;
  const g = canvas.getContext('2d') as CanvasRenderingContext2D;
  g.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  const text = createStory(g, shape, story, colours);
  const [show, flat, pull] = [createShow(), createFlat(g, true), createPull()];
  const [glass, frost] = [createGlass(), createFrost(g)];
  pull.whole();
  const length = marks.reduce((far, { start, end }) => Math.max(far, end ?? start), 0);
  const others = new Set(marks.filter(({ self }) => !self).map(({ owner }) => owner)).size;
  // Long enough to read the name of every company, as long as there are not too many.
  const run = Math.max(4.5, Math.min(8, 2.5 + others * 0.8));
  const seconds = BEFORE + run + AFTER;
  let at = 0;
  let depth = deep
    ? createDepth(deep, { onLost: () => (depth = null), fixed: true, any: fixed === true })
    : null;
  depth?.resize(w, h, SCALE);

  const paint = (passed: number | null) => {
    const share = Math.max(0, Math.min(1, (at - BEFORE) / run / ASKED));
    const told = at - BEFORE - run;
    const begun = at >= BEFORE;
    if (begun) show.table.set(marks);
    const time = passed === null ? length : begun ? pull.step(marks, share * length, passed, share < 1) : 0;
    const phase = !begun ? 'empty' : told > 0 ? 'done' : 'scanning';
    const sight: Sight = {
      phase,
      time,
      lens: null,
      hot: null,
      open: null,
      faced: null,
      over: null,
      pressed: false,
    };
    const { scene } = show.step(passed, {
      sight,
      box: !begun ? text.start : told > -0.1 ? text.box : text.open,
      hand: null,
      held: null,
      colours,
      host: story.host,
      straight: depth === null,
      over: null,
      still: false,
    });
    const pane = begun ? text.pane(told) : null;
    if (depth && deep) {
      glass.set(pane ? [{ ...pane, id: 'told', round: ROUND, frost: 0.75 }] : []);
      glass.step(null);
      // Shared pictures have milky glass in the dark too, because words about leaks are red.
      depth.paint({ ...scene, tone: 1 }, 0, glass.now());
      g.drawImage(deep, 0, 0, w, h);
    } else {
      flat.paint(scene, text.box, SCALE);
      if (pane) frost(pane, ROUND, SCALE);
    }
    const seen = marks.reduce(
      (sum, mark) => sum + (begun && mark.start <= time ? mark.members.length : 0),
      0,
    );
    text.draw(words(share * length), seen, at - BEFORE, told);
  };
  paint(0.001);
  if (depth && !fixed) {
    // Reading a pixel back waits until the graphics card is really done.
    g.getImageData(0, 0, 1, 1);
    const began = performance.now();
    paint(0.001);
    g.getImageData(0, 0, 1, 1);
    if (performance.now() - began > SLOW) depth = null;
    paint(0.001);
  }
  return {
    seconds,
    /** Moves on and draws. False once it is over. */
    step(passed: number): boolean {
      at = Math.min(seconds, at + passed);
      paint(passed);
      return at < seconds;
    },
    /** The last frame at once, which is also the picture. */
    end() {
      at = seconds;
      paint(null);
    },
  };
}

export type Film = ReturnType<typeof createFilm>;
