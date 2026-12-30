import { createPainter, type Scene } from './gl/painter.ts';
import { createPace } from './pace.ts';

/** Milliseconds for one picture that nobody would call moving. */
const SLOW = 60;
/** Pixels to draw at most. Smoothed four times over they already take some 250 MB of a laptop's memory. */
const MOST = 5e6;

type Hooks = { onLost: (slow: boolean) => void; fixed: boolean };

/** The drawing with a graphics card, as fine as that card can follow. */
export function createDepth(canvas: HTMLCanvasElement, { onLost, fixed }: Hooks) {
  let painter: ReturnType<typeof createPainter> = null;
  try {
    painter = createPainter(canvas);
  } catch (problem) {
    // A graphics driver that cannot build our programs. The flat drawing shows the same.
    console.warn(problem);
  }
  if (!painter) return null;
  let size = [1, 1, 1] as [number, number, number];
  let pace = createPace(1);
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
    /** `gap` is how long ago the last picture was, in seconds. */
    paint(scene: Scene, gap: number) {
      painter.paint(scene);
      if (fixed) return;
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
