import type { Box, Colours, Phase } from '@himay/map';
import { DYES } from '@himay/map/dye';

/**
 * For tests and films, which have no graphics card: ?draw=full uses the full drawing however slow, ?draw=flat never
 * does. Read once, because the address changes when a scan starts.
 */
export const wish = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('draw');

export const WIDE = 900;
const ROOMY = 1240;
/** Sizes of the cards on the table, as in the style sheets. */
const PANEL = 384;
const SHEET = 404;
const GAP = 16;
const BAR = 56;
const TIME = 76;
const RIBBON = 92;

const between = (least: number, v: number, most: number) => Math.max(least, Math.min(most, v));

/** What is left of the table once the cards that lie on it have taken their share. */
export function roomFor(w: number, h: number, phase: Phase, open: boolean): Box {
  const wide = innerWidth >= WIDE;
  if (phase === 'empty' || phase === 'failed' || phase === 'refused') {
    if (!wide) {
      const ball = h * (phase === 'empty' ? 0.42 : 0.36);
      return {
        w,
        h,
        l: 0,
        r: 0,
        t: 60,
        b: h - ball,
        words: { l: 14, r: w - 14, t: ball + 6, b: ball + h * 0.17 },
      };
    }
    const edge = between(24, w * 0.055, 96);
    const words = {
      l: edge - w * 0.012,
      r: w * 0.49,
      t: GAP + BAR + 34,
      b: h - between(64, h * 0.11, 120) - 236,
    };
    return { w, h, l: w * 0.5, r: 0, t: 0, b: 0, words };
  }
  if (phase === 'scanning')
    return wide
      ? { w, h, l: GAP, r: GAP, t: GAP + BAR + 12, b: GAP + RIBBON + 18 }
      : { w, h, l: 6, r: 6, t: 66, b: h * 0.3 };
  if (!wide) return { w, h, l: 6, r: 6, t: 66, b: h * (open ? 0.58 : 0.47) };
  // In a window of medium width there is no room for both: what is open takes the place of the result.
  const over = open && innerWidth < ROOMY;
  return {
    w,
    h,
    l: GAP * 2 + (over ? SHEET : PANEL),
    r: GAP + (open && !over ? SHEET + GAP : 0),
    t: GAP + BAR + 18,
    b: GAP + TIME + 18,
  };
}

/** Canvas knows nothing of CSS variables, so read the tokens once and again when the theme changes. */
export function colours(near: Element): Colours {
  const probe = document.createElement('i');
  // The cards have an ink of their own.
  probe.className = 'cloth';
  near.parentElement?.append(probe);
  const style = getComputedStyle(probe);
  const read = (name: string) => {
    probe.style.color = `var(--${name})`;
    return style.color;
  };
  const row = (name: string) => Array.from({ length: DYES }, (_, at) => read(`${name}${at + 1}`));
  probe.style.fontFamily = 'var(--sans)';
  const found = {
    table: read('table'),
    type: read('type'),
    wool: read('wool'),
    leak: read('red'),
    sans: style.fontFamily,
    dyes: row('dye'),
    tables: row('table'),
    dark:
      style.colorScheme === 'dark' ||
      (style.colorScheme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches),
  };
  // What is shared goes to people with other settings: its cloth is always the light one.
  probe.style.colorScheme = 'light';
  const cloth = { cloth: read('sheet'), ink: read('ink'), mute: read('mute'), warn: read('leak') };
  probe.remove();
  return { ...found, ...cloth };
}
