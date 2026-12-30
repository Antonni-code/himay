import { type Camera, createCamera } from './camera.ts';
import type { Look } from './draw.ts';
import { createDress, type Tones } from './dress.ts';
import { yarns } from './dye.ts';
import type { Rgb } from './gl/frame.ts';
import { createPainter } from './gl/painter.ts';
import { createPace } from './pace.ts';
import { createPanes, type Pane } from './panes.ts';
import type { Scene } from './scene.ts';
import { createSkin } from './skin.ts';
import type { Colours } from './types.ts';

/** Reads what a browser says a colour is: rgb(1 2 3) or color(srgb .1 .2 .3). */
function rgb(text: string): Rgb {
  const [r = 0, g = 0, b = 0] = (text.match(/-?[\d.]+(e-\d+)?/g) ?? []).map(Number);
  return text.startsWith('rgb') ? [r / 255, g / 255, b / 255] : [r, g, b];
}

const known = new WeakMap<Colours, Tones>();
export function tonesOf(colours: Colours): Tones {
  const tones = known.get(colours) ?? toned(colours);
  known.set(colours, tones);
  return tones;
}
function toned({ bg, acc, leak, yarn, sheet, dyes }: Colours): Tones {
  const paper = rgb(bg);
  const dark = paper[0] + paper[1] + paper[2] < 1.5;
  // As a line on paper thread has to be dark. As a thing in the light it shows its own colour: raw hemp.
  const [r, g, b] = rgb(yarn);
  const wool: Rgb = dark ? [r, g, b] : [r * 1.5, g * 1.4, b * 1.25];
  return {
    paper,
    pane: rgb(sheet),
    accent: rgb(acc),
    leak: rgb(leak),
    yarn: wool,
    yarns: yarns(wool, dyes.map(rgb)),
    dark,
  };
}

/** Milliseconds for one picture that nobody would call moving. */
const SLOW = 60;
/** Pixels to draw at most. Smoothed four times over they already take some 160 MB of a laptop's memory. */
const MOST = 5e6;

/** How far the table is tipped back while a page comes apart. To be read it lies straight again. */
const TILT = 0.46;

type Hooks = { onLost: (slow: boolean) => void; fixed: boolean };

/** Everything in space: the thread, the camera that turns it and the glass in front of it. */
export function createDepth(canvas: HTMLCanvasElement, { onLost, fixed }: Hooks) {
  let painter: ReturnType<typeof createPainter> = null;
  try {
    painter = createPainter(canvas, fixed);
  } catch (problem) {
    // A graphics driver that cannot build our programs. The flat drawing shows the same.
    console.warn(problem);
  }
  if (!painter) return null;
  const camera: Camera = createCamera();
  const panes = createPanes();
  const dress = createDress();
  const skin = createSkin();
  let size = [1, 1, 1] as [number, number, number];
  let pace = createPace(1);
  let pointer: readonly [number, number] = [-999, -999];
  let solid = 0;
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
    camera,
    panes: (next: Pane[]) => panes.set(next),
    away: panes.away,
    point(x: number, y: number) {
      pointer = [x, y];
    },
    solid(on: boolean) {
      solid = on ? 0.97 : 0;
    },
    resize(w: number, h: number, ratio: number) {
      if (ratio !== size[2]) pace = createPace(ratio);
      size = [w, h, ratio];
      fit();
    },
    /** `seconds` is null when nothing may travel: then everything is simply there. */
    paint(scene: Scene, look: Look, tones: Tones, seconds: number | null, gap: number): boolean {
      const { x, y, z, r } = scene.core();
      const middle = scene.middle();
      const touch = scene.touch.now();
      camera.centre(middle.x, middle.y);
      camera.tilt(look.phase === 'scanning' && seconds !== null ? TILT : 0);
      if (seconds === null) {
        camera.settle();
        panes.settle();
      }
      const turning = seconds !== null && camera.step(seconds);
      const flowing = seconds !== null && panes.step(seconds);
      const changing = dress.wear(scene, look, tones, seconds);
      const { strands } = scene;
      painter.paint({
        strands,
        camera,
        ball: Math.max(1, r),
        core: [x, y, z],
        ground: scene.ground(),
        wool: skin.pack(scene.ball, camera),
        rope: [scene.rope.slots[0] as number, scene.rope.slots.length, scene.flow()],
        thick: scene.thick(),
        touch: [touch.x, touch.y, touch.much],
        clock: look.clock ?? 0,
        wave: scene.wave(),
        threads: dress.threads(),
        beads: dress.beads(scene, look, tones),
        panes: panes.pack(),
        pointer,
        tones,
        solid,
      });
      if (!fixed) {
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
      }
      return turning || flowing || changing;
    },
    stop() {
      canvas.removeEventListener('webglcontextlost', lost);
      painter.free();
    },
  };
}

export type Depth = NonNullable<ReturnType<typeof createDepth>>;
