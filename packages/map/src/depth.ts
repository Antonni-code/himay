import { createPainter, type Scene } from './gl/painter.ts';
import type { Glass } from './glass.ts';
import { createPace } from './pace.ts';

/** Milliseconds for one picture that nobody would call moving. */
const SLOW = 60;
/** After this many the picture is drawn flat at once. The second one is measured, the first has to build the programs. */
const HOPELESS = 300;
/** Pixels to draw at most. Smoothed four times over they already take some 250 MB of a laptop's memory. */
const MOST = 5e6;

type Hooks = {
  onLost: (slow: boolean) => void;
  /** Keeps the full quality, however slow. */
  fixed: boolean;
  /** Is content with a stand-in for a graphics card. */
  any?: boolean;
};

/** The drawing with a graphics card, as fine as that card can follow. */
export function createDepth(canvas: HTMLCanvasElement, { onLost, fixed, any = fixed }: Hooks) {
  let painter: ReturnType<typeof createPainter> = null;
  try {
    painter = createPainter(canvas, any);
  } catch (problem) {
    // A graphics driver that cannot build our programs. The flat drawing shows the same.
    console.warn(problem);
  }
  if (!painter) return null;
  let size = [1, 1, 1] as [number, number, number];
  let pace = createPace(1);
  let drawn = 0;
  const lost = (event: Event) => {
    event.preventDefault();
    onLost(false);
  };
  canvas.addEventListener('webglcontextlost', lost);
  const fit = () => {
    const [w, h] = size;
    painter.size(w, h, fixed ? pace.density() : Math.min(pace.density(), Math.sqrt(MOST / (w * h))));
  };

  return {
    resize(w: number, h: number, ratio: number) {
      if (ratio !== size[2]) pace = createPace(ratio);
      size = [w, h, ratio];
      fit();
    },
    glaze: painter.glaze,
    /** `gap` is how long ago the last picture was, in seconds. */
    paint(scene: Scene, gap: number, glass: Glass | null = null) {
      const start = performance.now();
      painter.paint(scene, glass);
      if (fixed) return;
      if (drawn < 2) {
        painter.done();
        if (drawn++ && performance.now() - start > HOPELESS) return onLost(true);
      }
      let now = pace.pass(gap);
      if (now === 'stuck' || now === 'flat') {
        // A covered window gets few frames too, however quick the computer is. So look at the work itself.
        const began = performance.now();
        painter.done();
        const over = (performance.now() - began) / SLOW;
        if (over > 1) now = pace.coarser(over);
        else [now, pace] = ['changed', createPace(size[2])];
      }
      if (now === 'flat') onLost(true);
      else if (now === 'changed') fit();
    },
    stop() {
      canvas.removeEventListener('webglcontextlost', lost);
      painter.free();
    },
  };
}
export type Depth = NonNullable<ReturnType<typeof createDepth>>;
