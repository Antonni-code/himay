import { createDepth, tonesOf } from './depth.ts';
import { draw, type Look } from './draw.ts';
import { createLabels } from './labels.ts';
import type { LayoutInput } from './layout.ts';
import { names } from './names.ts';
import { createScene } from './scene.ts';
import { createStory, SCALE, SHAPES, type Shape, type Story } from './story.ts';
import type { Colours, Mark, Placed } from './types.ts';
import { createWinding } from './winding.ts';
import { time as words } from './words.ts';

type Options = {
  shape: Shape;
  marks: Mark[];
  story: Story;
  colours: Colours;
  solve: (input: LayoutInput) => Promise<Placed>;
  /** A second canvas to draw the thread on in space. Without it the film is drawn flat. */
  deep?: HTMLCanvasElement;
  /** Draws in space however long it takes. */
  fixed?: boolean;
};

/** Seconds of the whole ball at the start, and of the findings at the end. */
const BEFORE = 0.8;
const AFTER = 4.5;
/** A computer that needs longer than this for a frame draws the film flat, or making it would take minutes. */
const SLOW = 160;

/**
 * The same map as on the screen, but told by a clock of its own. Every frame follows from the one before it, so a slow
 * computer makes the same video as a fast one.
 */
export async function createFilm(
  canvas: HTMLCanvasElement,
  { shape, marks, story, colours, solve, deep, fixed }: Options,
) {
  const { w, h } = SHAPES[shape];
  canvas.width = w * SCALE;
  canvas.height = h * SCALE;
  const g = canvas.getContext('2d') as CanvasRenderingContext2D;
  g.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  const text = createStory(g, shape, story, colours);
  const placed = await solve({ marks, box: text.box });
  const scene = createScene();
  scene.reset();
  scene.set(marks, placed);
  const winding = createWinding();
  const labels = createLabels(
    g,
    () => colours,
    () => text.box,
  );
  const length = marks.reduce((far, { start, end }) => Math.max(far, end ?? start), 0);
  // A quick load is slowed down to be seen, a long one is told faster.
  const run = Math.max(3, Math.min(7, length / 1000));
  const seconds = BEFORE + run + AFTER;
  let at = 0;
  const flat = () => {
    depth = null;
  };
  let depth = deep ? createDepth(deep, { onLost: flat, fixed: true }) : null;
  depth?.resize(w, h, SCALE);
  const tones = depth && tonesOf(colours);

  const paint = (jump: boolean, passed: number) => {
    const share = Math.max(0, Math.min(1, (at - BEFORE) / run));
    const time = at < BEFORE ? -1 : share * length;
    const told = at - BEFORE - run;
    scene.aim(time, 'done', null, jump ? null : passed);
    const pulled = jump
      ? 0
      : winding.step('done', (share > 0 && share < 1) || scene.shrinks(), false, passed);
    scene.wind(pulled, passed || 1, text.box);
    if (jump) scene.strands.settle();
    else scene.strands.step(passed);
    g.fillStyle = colours.bg;
    g.fillRect(0, 0, w, h);
    labels.clear();
    const look: Look = {
      phase: 'done',
      time,
      now: time,
      lens: null,
      hot: null,
      rest: 1 - share,
      clock: jump ? null : at,
    };
    if (depth && deep && tones) {
      depth.paint(scene, look, tones, jump ? null : passed, 0);
      g.drawImage(deep, 0, 0, w, h);
      names(scene, look, colours, labels, depth.camera.see);
    } else draw(g, scene, look, colours, labels);
    const seen = marks.reduce((sum, mark) => sum + (mark.start <= time ? mark.members.length : 0), 0);
    text.draw(words(Math.max(0, time)), seen, told);
  };
  paint(true, 0);
  if (depth && !fixed) {
    // Reading a pixel back waits until the graphics card is really done.
    g.getImageData(0, 0, 1, 1);
    const began = performance.now();
    paint(true, 0);
    g.getImageData(0, 0, 1, 1);
    if (performance.now() - began > SLOW) flat();
    paint(true, 0);
  }
  return {
    seconds,
    /** Moves on and draws. False once it is over. */
    step(passed: number): boolean {
      at = Math.min(seconds, at + passed);
      paint(false, passed);
      return at < seconds;
    },
    /** The last frame at once, which is also the picture. */
    end() {
      at = seconds;
      paint(true, 0);
    },
  };
}

export type Film = Awaited<ReturnType<typeof createFilm>>;
