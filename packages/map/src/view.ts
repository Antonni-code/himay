import { createArranger } from './arrange.ts';
import { createDepth, type Depth, tonesOf } from './depth.ts';
import { draw, type Look } from './draw.ts';
import type { Tones } from './dress.ts';
import { createHands } from './hands.ts';
import { createLabels } from './labels.ts';
import type { LayoutInput } from './layout.ts';
import { names } from './names.ts';
import { nearest } from './near.ts';
import type { Away, Pane } from './panes.ts';
import { rings, type Tag } from './rings.ts';
import { createScene } from './scene.ts';
import { START, type ViewState } from './state.ts';
import { type Box, type Colours, isWhole, type Mark, type Placed } from './types.ts';
import { createWinding } from './winding.ts';

type Options = {
  solve: (input: LayoutInput) => Promise<Placed>;
  tag: Tag;
  /** Where to draw in space. Without it, or without WebGL2, everything is drawn flat on the first canvas. */
  deep?: HTMLCanvasElement;
  /** Keeps the full quality, however slow. */
  fixed?: boolean;
  onFlat?: () => void;
  /** Where the glass is, after every picture, for words that travel on it. */
  onFlow?: (away: Map<string, Away>) => void;
};

/** Owns the canvases. Everything it needs comes in through the functions it returns. */
export function createView(
  canvas: HTMLCanvasElement,
  { solve, tag, deep, fixed = false, onFlat, onFlow }: Options,
) {
  const g = canvas.getContext('2d') as CanvasRenderingContext2D;
  const scene = createScene();
  const frames: number[] = [];
  let box: Box = { w: 1, h: 1, l: 0, r: 0, t: 0, b: 0 };
  let colours = {} as Colours;
  let tones: Tones | null = null;
  let state = START;
  let hover: string | null = null;
  let [rest, clock, last, frame] = [1, 0, 0, 0];
  const labels = createLabels(
    g,
    () => colours,
    () => box,
  );
  const flow = () => onFlow?.(depth?.away() ?? new Map());
  const flatten = () => {
    if (!depth) return;
    depth.stop();
    depth = null;
    flow();
    onFlat?.();
    kick();
  };
  let depth: Depth | null = deep ? createDepth(deep, { onLost: flatten, fixed }) : null;
  if (deep && !depth) queueMicrotask(() => onFlat?.());

  const see = (point: [number, number, number]): [number, number, number] =>
    depth ? depth.camera.see(point) : [point[0], point[1], 1];
  const kick = () => {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(paint);
  };
  const aim = () => {
    scene.aim(state.time, state.phase, state.lens, box);
    kick();
  };
  /** Dots travel only while someone looks at leaks or the scan is running, so an idle page costs nothing. */
  const travels = () =>
    !state.still &&
    !document.hidden &&
    (state.lens === 'leaks' || state.phase === 'scanning') &&
    scene.marks().some((mark) => mark.leak === 'confirmed' && !mark.self && mark.start <= state.time);

  const arranger = createArranger(solve, {
    /** While a page is still loading, marks start from where they are. */
    from: () => {
      const old = scene.placed();
      return state.phase === 'scanning' && old?.ids.length ? { ids: old.ids, x: old.x, y: old.y } : undefined;
    },
    box: () => box,
    done(marks, placed, jump) {
      scene.set(marks, placed);
      aim();
      if (jump) scene.strands.settle();
    },
  });

  const winding = createWinding();
  const hands = createHands({ scene, winding, kick, depth: () => depth, state: () => state, box: () => box });

  function paint(at: number) {
    frame = 0;
    const gap = (at - last) / 1000;
    const seconds = Math.min(0.034, Math.max(0.001, gap));
    last = at;
    const began = performance.now();
    clock += seconds;
    const { still, phase } = state;
    const goal = isWhole(phase) || phase === 'scanning' ? 1 : 0;
    rest = still ? goal : rest + (goal - rest) * Math.min(1, seconds * 6);
    if (Math.abs(goal - rest) < 0.01) rest = goal;
    const turn = depth && !still ? winding.step(phase, seconds) : 0;
    if (turn) scene.wind(turn);
    const { r } = scene.core();
    const touched = isWhole(phase) ? hands.touch(r) : null;
    if (still) scene.strands.settle();
    const poke = touched ? { at: touched, reach: r * 0.42, push: r * 34 } : null;
    const moves = !still && scene.strands.step(seconds, poke);
    g.clearRect(0, 0, box.w, box.h);
    labels.clear();
    const dots = travels();
    const look: Look = { ...state, rest, clock: dots ? clock : null };
    let flows = false;
    if (depth && tones) {
      flows = depth.paint(scene, look, tones, still ? null : seconds, gap);
      // Painting may have shown that this computer cannot follow, and given up the space.
      flow();
      if (!isWhole(phase) && scene.placed()) names(scene, look, colours, labels, see);
    } else if (tones) draw(g, scene, look, colours, labels);
    if (!isWhole(phase)) rings(g, scene, { ...state, hover }, colours, labels, tag, see);
    frames.push(performance.now() - began);
    if (frames.length > 600) frames.shift();
    if (!document.hidden && (moves || turn || flows || dots || rest !== goal))
      frame ||= requestAnimationFrame(paint);
  }

  scene.reset();
  return {
    frames,
    /** False where everything is drawn flat. */
    deep: () => depth !== null,
    marks: scene.marks,
    /** `fresh` starts over with a whole ball. */
    setMarks(marks: Mark[], fresh = false) {
      if (fresh) {
        arranger.drop();
        scene.reset();
      }
      arranger.want(marks);
    },
    setState(next: Partial<ViewState>) {
      const { phase, lens } = state;
      state = { ...state, ...next };
      if (state.phase !== phase || state.lens !== lens) depth?.camera.front();
      const moved = 'time' in next || 'phase' in next || 'lens' in next;
      if (moved) aim();
      else kick();
    },
    setColours(next: Colours) {
      colours = next;
      tones = tonesOf(next);
      labels.forget();
      kick();
    },
    setSolid(on: boolean) {
      depth?.solid(on);
      kick();
    },
    setPanes(panes: Pane[]) {
      depth?.panes(panes);
      flow();
      kick();
    },
    resize(next: Box, ratio: number) {
      const first = box.w === 1;
      if (first || box.w !== next.w || box.h !== next.h) {
        canvas.width = Math.round(next.w * ratio);
        canvas.height = Math.round(next.h * ratio);
        depth?.resize(next.w, next.h, ratio);
      }
      const jump = first || box.w !== next.w || box.h !== next.h;
      box = next;
      g.setTransform(ratio, 0, 0, ratio, 0, 0);
      arranger.again(jump);
      kick();
    },
    /** The mark under a point, with more room for a finger than for a mouse. */
    near: (x: number, y: number, reach: number) => nearest(scene, state.time, see, [x, y], reach),
    hover(id: string | null) {
      if (id === hover) return;
      hover = id;
      kick();
    },
    ...hands.moves,
    wake: kick,
    stop() {
      arranger.drop();
      cancelAnimationFrame(frame);
      depth?.stop();
      depth = null;
    },
  };
}

export type View = ReturnType<typeof createView>;
