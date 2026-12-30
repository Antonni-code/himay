import { createArranger } from './arrange.ts';
import { EYE } from './camera.ts';
import { tonesOf } from './depth.ts';
import { draw, type Look } from './draw.ts';
import type { Tones } from './dress.ts';
import { createArrival } from './flat/arrival.ts';
import { createCrew } from './flat/crew.ts';
import { createHands } from './hands.ts';
import { createLabels } from './labels.ts';
import { names } from './names.ts';
import { nearest } from './near.ts';
import type { Pane } from './panes.ts';
import { createPull } from './pull.ts';
import { createRings } from './rings.ts';
import { createScene } from './scene.ts';
import { createSpace } from './space.ts';
import { aboutOf, type Options, START, toldOf, travels, type ViewState } from './state.ts';
import { type Box, type Colours, isWhole, type Mark } from './types.ts';
import { createWinding } from './winding.ts';

/** Owns the canvases. Everything it needs comes in through the functions it returns. */
export function createView(
  canvas: HTMLCanvasElement,
  { solve, tag, help, deep, fixed = false, onSpace, onFlow }: Options,
) {
  const g = canvas.getContext('2d') as CanvasRenderingContext2D;
  const scene = createScene();
  const frames: number[] = [];
  let box: Box = { w: 1, h: 1, l: 0, r: 0, t: 0, b: 0 };
  let [colours, tones]: [Colours, Tones | null] = [{} as Colours, null];
  let [state, hover]: [ViewState, string | null] = [START, null];
  let [clock, last, frame, comes] = [0, 0, 0, false];
  const paper = [g, () => colours, () => box] as const;
  const labels = createLabels(...paper);
  const crew = createCrew(help);
  const arrival = createArrival();
  const space = deep
    ? createSpace(deep, {
        fixed,
        changed(on) {
          if (on) crew.stop();
          flow();
          onSpace?.(on);
          kick();
        },
      })
    : null;
  const depth = () => space?.now() ?? null;
  const flow = () => onFlow?.(depth()?.away() ?? new Map());

  const see = (p: [number, number, number]): [number, number, number] =>
    depth()?.camera.see(p) ?? [p[0], p[1], 1];
  const rings = createRings(...paper, tag, see);
  const kick = () => {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(paint);
  };
  const pull = createPull();
  /** Says where every strand should be. It gets there bit by bit, or at once when `seconds` is null. */
  const place = (seconds: number | null) => {
    const { time, phase, lens, hot, still } = state;
    const more = phase === 'scanning' || arranger.busy();
    // Whoever looks for something should not have to wait for it.
    const reach = pull.step(scene.marks(), time, still || lens || hot ? null : (seconds ?? 0), more);
    comes = scene.aim(reach, phase, aboutOf(state, hover), still ? null : seconds);
  };

  const arranger = createArranger(solve, {
    /** While a page is still loading, marks start from where they are. */
    from: () => {
      const old = scene.placed();
      return state.phase === 'scanning' && old?.bundles.length ? { bundles: old.bundles } : undefined;
    },
    box: () => box,
    done(marks, placed, jump) {
      scene.set(marks, placed);
      place(jump ? null : 0);
      if (jump) scene.strands.settle();
      kick();
    },
  });
  const winding = createWinding();
  const stir = () => {
    comes = true;
    kick();
  };
  const hands = createHands({ scene, winding, kick, stir, depth, state: () => state, box: () => box });

  function paint(at: number) {
    frame = 0;
    const gap = (at - last) / 1000;
    const seconds = Math.min(0.034, Math.max(0.001, gap));
    last = at;
    const began = performance.now();
    clock += seconds;
    const { still, phase } = state;
    // By the clock, not by the picture: a slow computer draws fewer steps, but nobody waits longer.
    const passed = Math.min(0.25, gap);
    hands.lean();
    if (phase === 'scanning' || pull.busy() || comes) place(passed);
    const swells = scene.swells(hover, still ? null : passed);
    const felt = scene.touch.step(passed, still) || swells;
    const spin = still ? 0 : winding.step(phase, passed, depth() !== null);
    const turn = scene.wind(spin, still ? null : passed, box, depth() ? EYE : undefined);
    if (still) scene.strands.settle();
    const moves = !still && scene.strands.step(seconds);
    g.clearRect(0, 0, box.w, box.h);
    labels.clear(still ? null : seconds);
    const dots = !document.hidden && travels(state, scene.marks(), pull.reach());
    const [time, told] = [pull.reach(), toldOf(scene, state, hover)];
    const look: Look = { ...state, time, now: state.time, clock: dots ? clock : null, told };
    let flows = false;
    const deeply = depth();
    if (deeply && tones) {
      flows = deeply.paint(scene, look, tones, still ? null : seconds, gap);
      // Painting may have shown that this computer cannot follow, and given up the space.
      flow();
      if (!isWhole(phase) && scene.placed()) names(scene, look, colours, labels, see);
    } else if (tones) flows = draw(g, scene, look, colours, labels, crew);
    const seen = tones ? arrival.now(at, crew.ready(), deeply !== null) : 1;
    if (seen < 1 || canvas.style.opacity) canvas.style.opacity = seen < 1 ? String(seen) : '';
    flows ||= seen < 1;
    if (!isWhole(phase) && tones && rings(scene, { ...state, time: look.time, hover }, seconds)) flows = true;
    frames.push(performance.now() - began);
    if (frames.length > 600) frames.shift();
    const named = labels.moves() || comes;
    if (!document.hidden && (moves || turn || felt || flows || dots || pull.busy() || named))
      frame ||= requestAnimationFrame(paint);
  }

  scene.reset();
  return {
    frames,
    /** False where everything is drawn flat. */
    deep: () => depth() !== null,
    marks: scene.marks,
    /** `fresh` starts over with a whole ball. */
    setMarks(marks: Mark[], fresh = false) {
      if (fresh) {
        arranger.drop();
        scene.reset();
        pull.whole();
      }
      arranger.want(marks);
    },
    setState(next: Partial<ViewState>) {
      const { phase, lens } = state;
      state = { ...state, ...next };
      if (state.phase !== phase || state.lens !== lens) depth()?.camera.front();
      // Another lens lays threads elsewhere. Another moment only lets go of some, which the next picture does.
      if (state.lens !== lens) place(0);
      stir();
    },
    setColours(next: Colours) {
      colours = next;
      tones = tonesOf(next);
      labels.forget();
      kick();
    },
    setSolid(on: boolean) {
      space?.solid(on);
      kick();
    },
    setPanes(panes: Pane[]) {
      space?.panes(panes);
      flow();
      kick();
    },
    resize(next: Box, ratio: number) {
      const jump = box.w === 1 || box.w !== next.w || box.h !== next.h;
      if (jump) {
        canvas.width = Math.round(next.w * ratio);
        canvas.height = Math.round(next.h * ratio);
        space?.resize(next.w, next.h, ratio);
      }
      box = next;
      g.setTransform(ratio, 0, 0, ratio, 0, 0);
      arranger.again(jump);
      kick();
    },
    /** The mark under a point, with more room for a finger than for a mouse. */
    near: (x: number, y: number, reach: number) => nearest(scene, pull.reach(), see, [x, y], reach),
    hover(id: string | null) {
      if (id === hover) return;
      hover = id;
      stir();
    },
    ...hands.moves,
    wake: kick,
    stop() {
      arranger.drop();
      cancelAnimationFrame(frame);
      space?.stop();
      crew.stop();
    },
  };
}

export type View = ReturnType<typeof createView>;
