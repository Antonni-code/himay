import { createFlat } from './flat/painter.ts';
import { createGlass } from './glass.ts';
import { createGrip } from './grip.ts';
import { handsOn } from './hands.ts';
import type { Pane } from './panes.ts';
import type { Pin } from './pins.ts';
import { createPull } from './pull.ts';
import { STROKED } from './roll.ts';
import { createShow } from './show.ts';
import { createSpace } from './space.ts';
import { type Options, START, sightOf, type ViewState } from './state.ts';
import { type Box, type Colours, isWhole, type Mark } from './types.ts';

/** Seconds that the yarn can go on in one go without jumping. */
const STEP = 0.034;

/** Owns the canvases. Everything it needs comes in through the functions it returns. */
export function createView(canvas: HTMLCanvasElement, options: Options) {
  const { deep, fixed = false, onSpace, onTag, onReady, onPale, onFlow } = options;
  const g = canvas.getContext('2d') as CanvasRenderingContext2D;
  const [show, flat, pull] = [createShow(), createFlat(g), createPull()];
  const [grip, glass] = [createGrip(show), createGlass()];
  const frames: number[] = [];
  let box: Box = { w: 1, h: 1, l: 0, r: 0, t: 0, b: 0 };
  let [state, colours]: [ViewState, Colours | null] = [START, null];
  let marks: Mark[] = [];
  let [last, frame, density, ready] = [0, 0, 1, false];
  /** The table has to be drawn again, not only the glass over it. */
  let fresh = true;
  let [pale, tone]: [boolean | null, number] = [null, 0];

  const ask = () => {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(paint);
  };
  const kick = () => {
    fresh = true;
    ask();
  };
  /** Balls may have somewhere to go, too. */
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
    const drawn = depth();
    const flows = glass.step(state.still ? null : Math.min(0.1, gap || 0.001));
    if (drawn) onFlow?.(glass.away());
    if (!fresh && drawn) {
      drawn.glaze(glass.now(), tone);
      frames.push(performance.now() - began);
      if (flows && !document.hidden) frame ||= requestAnimationFrame(paint);
      return;
    }
    fresh = false;
    const { phase, time, lens, hot, selected, owner, host, still } = state;
    // A slow computer shows fewer pictures of it, not slower yarn. In space nearly all the time goes into the picture
    // itself, so there is more of it left for steps.
    const steps = Math.max(1, Math.min(drawn ? 8 : 4, Math.round(gap / STEP)));
    const dt = Math.min(STEP, Math.max(0.001, gap / steps));
    const more = phase === 'scanning';
    // Whoever looks for something should not have to wait for it.
    const hurry = still || lens !== null || hot !== null || selected !== null || owner !== null;
    const reach = pull.step(marks, time, hurry ? null : Math.min(0.25, gap), more);
    grip.step(dt * steps, whole());
    const [held, over] = [grip.held(), grip.over()];
    const moment = {
      sight: sightOf(state, reach, marks, held?.ball ?? over.ball, grip.pressing(), grip.tip()),
      box,
      hand: grip.hand(),
      held,
      colours,
      host,
      straight: !drawn,
      over: over.pin?.mark.id ?? null,
      still,
    };
    let now = show.step(still ? null : dt, moment);
    for (let n = 1; n < steps && !still; n++) now = show.step(dt, moment);
    const { scene, moves } = now;
    if (now.pale !== pale) onPale?.(now.pale);
    pale = now.pale;
    tone = scene.tone;
    grip.offer(scene.pins);
    let behind = false;
    if (drawn) drawn.paint(scene, gap, glass.now());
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
    if (document.hidden) return;
    fresh ||= moves || behind || held !== null || pull.busy() || (more && !still);
    if (fresh || (flows && drawn)) frame ||= requestAnimationFrame(paint);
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
    ...handsOn(grip, whole, kick, stir),
    /** Where the glass lies that has to be drawn. */
    setPanes(panes: Pane[]) {
      glass.set(panes);
      kick();
    },
    setSolid(on: boolean) {
      glass.solid(on);
      kick();
    },
    /** A hand anywhere over the page: the glass is lit under it, and waves where it presses. Null once it has left. */
    light(at: { x: number; y: number } | null, press = false) {
      if (at) glass.point(at.x, at.y);
      else glass.leave();
      if (at && !state.still && whole()) {
        show.table.stay();
        kick();
      }
      if (at && press && !state.still) glass.press(at.x, at.y);
      if (depth()) ask();
    },
    /** Somebody types an address: the ball feels it. */
    tug(much: number) {
      show.table.roll(much * 0.1, much * 0.3, STROKED);
      show.tug(much);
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
