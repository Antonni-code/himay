import type { Box, Colours, LayoutInput, Phase, Placed } from '@himay/map';
import { DYES } from '@himay/map/dye';

/**
 * For tests and films, which have no graphics card: ?draw=full draws in space however slow, ?draw=flat never does. Read
 * once, because the address changes when a scan starts.
 */
export const wish = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('draw');

export const WIDE = 900;
const ROOMY = 1240;
/** Sizes of what floats over the map, as in the style sheets. */
const PANEL = 384;
const SHEET = 404;
const GAP = 16;
const BAR = 52;
const TIME = 76;

/** What is left of the canvas once the panels that lie on it have taken their share. */
export function roomFor(w: number, h: number, phase: Phase, open: boolean): Box {
  const wide = innerWidth >= WIDE;
  if (phase === 'empty' || phase === 'failed' || phase === 'refused')
    return wide ? { w, h, l: w * 0.42, r: -w * 0.03, t: 0, b: 0 } : { w, h, l: 0, r: 0, t: 20, b: h * 0.46 };
  if (!wide) return { w, h, l: 18, r: 18, t: 74, b: h * (open ? 0.6 : 0.47) };
  // In a window of medium width there is no room for both: what is open lies over the words.
  const over = open && innerWidth < ROOMY;
  return {
    w,
    h,
    l: GAP * 2 + (over ? SHEET : PANEL) + 22,
    r: GAP + (open && !over ? SHEET + GAP : 0) + 22,
    t: GAP + BAR + 26,
    b: GAP + TIME + 26,
  };
}

/** Canvas knows nothing of CSS variables, so read the tokens once and again when the theme changes. */
export function colours(near: Element): Colours {
  const probe = document.createElement('i');
  near.parentElement?.append(probe);
  const style = getComputedStyle(probe);
  const read = (name: string) => {
    probe.style.color = `var(--${name})`;
    return style.color;
  };
  const font = (name: string) => {
    probe.style.fontFamily = `var(--${name})`;
    return style.fontFamily;
  };
  const found = {
    bg: read('bg'),
    ink: read('ink'),
    mute: read('mute'),
    acc: read('acc'),
    leak: read('leak'),
    yarn: read('yarn'),
    sheet: read('sheet'),
    sans: font('sans'),
    mono: font('mono'),
    dyes: Array.from({ length: DYES }, (_, at) => read(`dye${at + 1}`)),
  };
  probe.remove();
  return found;
}

/** One more thread that draws rows of the ball, where there is no graphics card for it. */
export const help = () => new Worker(new URL('./ball-worker.ts', import.meta.url), { type: 'module' });

/** Works out layouts in a second thread, one at a time. Where that thread cannot start, in this one. */
export function solver() {
  let worker: Worker | null = new Worker(new URL('./layout-worker.ts', import.meta.url), { type: 'module' });
  let rescue = () => {};
  worker.onerror = () => {
    worker = null;
    rescue();
  };
  const solve = (input: LayoutInput) =>
    new Promise<Placed>((done, fail) => {
      rescue = () => {
        import('@himay/map/layout').then(({ layout }) => done(layout(input))).catch(fail);
      };
      if (!worker) return rescue();
      worker.onmessage = ({ data }: MessageEvent<Placed>) => done(data);
      worker.postMessage(input);
    });
  return { solve, stop: () => worker?.terminate() };
}
