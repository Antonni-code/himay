import { draw, type Look } from './draw.ts';
import { createLabels } from './labels.ts';
import type { LayoutInput } from './layout.ts';
import { rings } from './rings.ts';
import { createScene } from './scene.ts';
import type { Box, Colours, Lens, Mark, Phase, Placed } from './types.ts';
import { isWhole } from './types.ts';

export type ViewState = {
  phase: Phase;
  time: number;
  lens: Lens;
  hot: Set<string> | null;
  selected: string | null;
  focused: string | null;
  still: boolean;
};

type Options = {
  solve: (input: LayoutInput) => Promise<Placed>;
  tag: (id: string) => { name: string; value: string } | null;
};

/** Owns one canvas. Everything it needs comes in through the functions it returns. */
export function createView(canvas: HTMLCanvasElement, { solve, tag }: Options) {
  const g = canvas.getContext('2d') as CanvasRenderingContext2D;
  const scene = createScene();
  const frames: number[] = [];
  let box: Box = { w: 1, h: 1, l: 0, r: 0, t: 0, b: 0 };
  let colours: Colours = {
    bg: '#fff',
    ink: '#000',
    mute: '#777',
    acc: '#00f',
    leak: '#f00',
    sans: 'sans-serif',
    mono: 'monospace',
  };
  let state: ViewState = {
    phase: 'empty',
    time: 0,
    lens: null,
    hot: null,
    selected: null,
    focused: null,
    still: false,
  };
  let hover: string | null = null;
  let wanted: Mark[] = [];
  let ticket = 0;
  let busy = false;
  let again = false;
  let rest = 1;
  let clock = 0;
  let last = 0;
  let frame = 0;
  const labels = createLabels(
    g,
    () => colours,
    () => box,
  );

  const kick = () => {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(paint);
  };
  const aim = () => {
    scene.aim(state.time, state.phase, state.lens);
    kick();
  };
  /** Dots travel only while someone looks at leaks or the scan is running, so an idle page costs nothing. */
  const travels = () =>
    !state.still &&
    !document.hidden &&
    (state.lens === 'leaks' || state.phase === 'scanning') &&
    scene.marks().some((mark) => mark.leak === 'confirmed' && !mark.self && mark.start <= state.time);

  function paint(now: number) {
    frame = 0;
    const seconds = Math.min(0.034, Math.max(0.001, (now - last) / 1000));
    last = now;
    const began = performance.now();
    clock += seconds;
    const goal = isWhole(state.phase) || state.phase === 'scanning' ? 1 : 0;
    rest = state.still ? goal : rest + (goal - rest) * Math.min(1, seconds * 6);
    if (Math.abs(goal - rest) < 0.01) rest = goal;
    if (state.still) scene.strands.settle();
    const moving = state.still ? false : scene.strands.step(seconds);
    g.clearRect(0, 0, box.w, box.h);
    labels.clear();
    const dots = travels();
    const look: Look = { ...state, rest, clock: dots ? clock : null };
    draw(g, scene, look, colours, labels);
    if (!isWhole(state.phase)) rings(g, scene, { ...state, hover }, colours, labels, tag);
    frames.push(performance.now() - began);
    if (frames.length > 600) frames.shift();
    if (moving || dots || rest !== goal) frame = requestAnimationFrame(paint);
  }

  /** Layouts run one at a time elsewhere. Only the newest wish is worked out next. */
  async function arrange(jump: boolean) {
    if (busy) {
      again = true;
      return;
    }
    busy = true;
    const mine = ticket;
    const marks = wanted;
    const old = scene.placed();
    const from =
      state.phase === 'scanning' && old?.ids.length ? { ids: old.ids, x: old.x, y: old.y } : undefined;
    try {
      const placed = await solve({ marks, box, ...(from && { from }) });
      if (mine === ticket) {
        scene.set(marks, placed);
        aim();
        if (jump) scene.strands.settle();
      }
    } finally {
      busy = false;
      if (again) {
        again = false;
        void arrange(false);
      }
    }
  }

  scene.reset();
  return {
    frames,
    marks: scene.marks,
    /** `fresh` starts over with a whole ball. */
    setMarks(marks: Mark[], fresh = false) {
      if (fresh) {
        ticket++;
        again = busy;
        scene.reset();
      }
      wanted = marks;
      void arrange(false);
    },
    setState(next: Partial<ViewState>) {
      const moved = 'time' in next || 'phase' in next || 'lens' in next;
      state = { ...state, ...next };
      if (moved) aim();
      else kick();
    },
    setColours(next: Colours) {
      colours = next;
      labels.forget();
      kick();
    },
    resize(next: Box, ratio: number) {
      const jump = box.w === 1 || box.w !== next.w || box.h !== next.h;
      box = next;
      canvas.width = Math.round(next.w * ratio);
      canvas.height = Math.round(next.h * ratio);
      g.setTransform(ratio, 0, 0, ratio, 0, 0);
      void arrange(jump);
      kick();
    },
    /** The mark under a point, with more room for a finger than for a mouse. */
    near(x: number, y: number, reach: number): string | null {
      let best: string | null = null;
      let least = reach;
      scene.marks().forEach((mark, at) => {
        if (mark.start > state.time) return;
        const [mx, my] = scene.strands.end(scene.slotOf(at));
        const far = Math.max(0, Math.hypot(mx - x, my - y) - (scene.placed()?.r[at] ?? 0));
        if (far >= least) return;
        least = far;
        best = mark.id;
      });
      return best;
    },
    hover(id: string | null) {
      if (id === hover) return;
      hover = id;
      kick();
    },
    wake: kick,
    stop() {
      ticket++;
      cancelAnimationFrame(frame);
    },
  };
}

export type View = ReturnType<typeof createView>;
