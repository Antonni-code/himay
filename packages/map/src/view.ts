import { createFlat } from './flat/painter.ts';
import { createGrip } from './grip.ts';
import type { Pin } from './pins.ts';
import { createPull } from './pull.ts';
import { createShow } from './show.ts';
import { createSpace } from './space.ts';
import { type Found, type Options, START, type ViewState } from './state.ts';
import { type Box, type Colours, isWhole, type Mark } from './types.ts';

/** Seconds that the yarn can go on in one go without jumping. */
const STEP = 0.034;

/** Owns the canvases. Everything it needs comes in through the functions it returns. */
export function createView(canvas: HTMLCanvasElement, options: Options) {
  const { deep, fixed = false, onSpace, onTag, onReady } = options;
  const g = canvas.getContext('2d') as CanvasRenderingContext2D;
  const [show, flat, pull] = [createShow(), createFlat(g), createPull()];
  const grip = createGrip(show);
  const frames: number[] = [];
  let box: Box = { w: 1, h: 1, l: 0, r: 0, t: 0, b: 0 };
  let [state, colours]: [ViewState, Colours | null] = [START, null];
  let marks: Mark[] = [];
  let [last, frame, density, ready] = [0, 0, 1, false];

  const kick = () => {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(paint);
  };
  const stir = () => {
    show.table.stir();
    kick();
  };
  const space = deep
    ? createSpace(deep, {
        fixed,
        changed(on) {
          flat.clear();
          onSpace?.(on);
          kick();
        },
      })
    : null;
  const depth = () => space?.now() ?? null;
  const whole = () => isWhole(state.phase);
  const ownerOf = (id: string | null) =>
    id === null ? null : (marks.find((mark) => mark.id === id)?.owner ?? null);
  /** Says where the pin is that wants its name shown. */
  const tell = (pins: Pin[]) => {
    const id = grip.over().pin?.mark.id ?? state.focused;
    const pin = id === null ? undefined : pins.find(({ mark }) => mark.id === id);
    const at = pin && show.view()?.eye.see(pin.head);
    onTag?.(pin && at ? { id: pin.mark.id, x: at[0], y: at[1] - pin.r * at[2] } : null);
  };

  function paint(at: number) {
    frame = 0;
    const gap = Math.max(0, (at - last) / 1000);
    last = at;
    if (!colours || box.w < 2) return;
    const began = performance.now();
    const { phase, time, lens, hot, selected, focused, owner, host, still } = state;
    // A slow computer shows fewer pictures of it, not slower yarn.
    const steps = Math.max(1, Math.min(4, Math.round(gap / STEP)));
    const dt = Math.min(STEP, Math.max(0.001, gap / steps));
    const more = phase === 'scanning';
    // Whoever looks for something should not have to wait for it.
    const hurry = still || lens !== null || hot !== null || selected !== null || owner !== null;
    const reach = pull.step(marks, time, hurry ? null : Math.min(0.25, gap), more);
    grip.step(dt * steps, whole());
    const [held, over] = [grip.held(), grip.over()];
    const drawn = depth();
    const moment = {
      sight: {
        phase,
        time: reach,
        lens,
        hot,
        open: ownerOf(selected) ?? owner,
        faced: focused ?? selected,
        over: held?.ball.owner ?? over.ball?.owner ?? ownerOf(focused),
        pressed: grip.pressing(),
      },
      box,
      hand: grip.hand(),
      held,
      colours,
      host,
      straight: !drawn,
      over: over.pin?.mark.id ?? null,
      still,
    };
    let { scene, moves } = show.step(still ? null : dt, moment);
    for (let n = 1; n < steps && !still; n++) ({ scene, moves } = show.step(dt, moment));
    grip.offer(scene.pins);
    let behind = false;
    if (drawn) drawn.paint(scene, gap);
    else {
      g.setTransform(density, 0, 0, density, 0, 0);
      behind = flat.paint(scene, box, density);
    }
    tell(scene.pins);
    if (!ready) {
      ready = true;
      onReady?.();
    }
    frames.push(performance.now() - began);
    if (frames.length > 3000) frames.shift();
    if (!document.hidden && (moves || behind || held || pull.busy() || (more && !still)))
      frame ||= requestAnimationFrame(paint);
  }

  return {
    frames,
    /** False where everything is drawn flat. */
    deep: () => depth() !== null,
    /** `fresh` starts over with a whole ball: what was out goes back into it. */
    setMarks(next: Mark[], fresh = false) {
      marks = next;
      show.table.set(next);
      if (fresh) pull.whole();
      stir();
    },
    setState(next: Partial<ViewState>) {
      state = { ...state, ...next };
      stir();
    },
    setColours(next: Colours) {
      colours = next;
      show.recolour();
      flat.clear();
      kick();
    },
    resize(next: Box, ratio: number) {
      if (box.w !== next.w || box.h !== next.h || ratio !== density) {
        canvas.width = Math.round(next.w * ratio);
        canvas.height = Math.round(next.h * ratio);
        space?.resize(next.w, next.h, ratio);
        show.ink.again();
      }
      [box, density] = [next, ratio];
      stir();
    },
    near: (x: number, y: number, reach: number): Found => (whole() ? null : grip.near(x, y, reach)),
    grabs: grip.grabs,
    point(x: number, y: number) {
      grip.point(x, y, whole());
      kick();
    },
    leave() {
      grip.leave();
      kick();
    },
    press(x: number, y: number) {
      grip.press(x, y);
      stir();
    },
    drag(dx: number, dy: number, x: number, y: number) {
      grip.drag(dx, dy, x, y, whole());
      stir();
    },
    letGo() {
      grip.letGo();
      stir();
    },
    /** Somebody types an address: the ball feels it. */
    tug(much: number) {
      show.table.roll(much * 0.3, much);
      kick();
    },
    /** Letters have arrived. */
    letters() {
      show.ink.again();
      kick();
    },
    wake: kick,
    stop() {
      cancelAnimationFrame(frame);
      space?.stop();
    },
  };
}

export type View = ReturnType<typeof createView>;
