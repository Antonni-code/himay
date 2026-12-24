import type { Box, Colours, LayoutInput, Phase } from '@himay/map';

export const WIDE = 900;
/** Size of the details sheet, as in sheet.css and phone.css. */
const SHEET = 380;
const SHEET_HIGH = 0.58;
const HEADER = 62;

/** What is left of the canvas once the panels that lie on it have taken their share. */
export function roomFor(w: number, h: number, phase: Phase, open: boolean): Box {
  const wide = innerWidth >= WIDE;
  if (phase === 'empty') {
    const side = wide ? w * 0.27 : 20;
    return { w, h, l: side, r: side, t: 20, b: wide ? 250 : 300 };
  }
  const covered = open ? Math.max(0, HEADER + h - innerHeight * (1 - SHEET_HIGH)) : 0;
  if (!wide) return { w, h, l: 14, r: 14, t: 12, b: 12 + covered };
  return { w, h, l: 372, r: 14 + (open ? SHEET : 0), t: 22, b: 78 };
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
    sans: font('sans'),
    mono: font('mono'),
  };
  probe.remove();
  return found;
}

/** Works out layouts in a second thread, one at a time. */
export function solver<Placed>() {
  const worker = new Worker(new URL('./layout-worker.ts', import.meta.url), { type: 'module' });
  const solve = (input: LayoutInput) =>
    new Promise<Placed>((done, fail) => {
      worker.onmessage = ({ data }: MessageEvent<Placed>) => done(data);
      worker.onerror = () => fail(new Error('the layout could not be worked out'));
      worker.postMessage(input);
    });
  return { solve, stop: () => worker.terminate() };
}
