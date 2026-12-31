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
/** How far balls may lie under the glass, which shows them. The words stay where they can be read. */
const [SIDE, BARS] = [70, 40];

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
    // Under the address field, which lies below the words.
    const field = { l: edge, r: edge + Math.min(600, w * 0.44), y: words.b + 200 };
    const long = field.r - field.l;
    const tail: Box['tail'] = [
      [-90, field.y - 60],
      [field.l + long * 0.04, field.y + 12],
      [field.l + long * 0.3, field.y + 15],
      [field.l + long * 0.56, field.y - 15],
      [field.l + long * 0.82, field.y - 6],
      [field.r + 40, field.y + 26],
      [w * 0.62, h * 0.8],
      [w * 0.75, h * 0.5],
    ];
    return { w, h, l: w * 0.5, r: 0, t: 0, b: 0, words, ...(phase === 'empty' && { tail }) };
  }
  if (phase === 'scanning')
    return wide
      ? { w, h, l: GAP, r: GAP, t: GAP + BAR + 12, b: GAP + RIBBON + 18 }
      : { w, h, l: 6, r: 6, t: 66, b: h * 0.3 };
  if (!wide) return { w, h, l: 6, r: 6, t: 66, b: h * (open ? 0.58 : 0.47) };
  // In a window of medium width there is no room for both: what is open takes the place of the result.
  const over = open && innerWidth < ROOMY;
  const tail: Box['tail'] = [
    [120, h + 80],
    [170, h * 0.9],
    [270, h * 0.79],
    [120, h * 0.68],
    [84, h * 0.5],
    [230, h * 0.41],
    [330, h * 0.55],
    [480, h * 0.6],
    [w * 0.62, h * 0.45],
  ];
  return {
    w,
    h,
    tail,
    under: { l: SIDE, r: open && !over ? SIDE : 0, t: BARS, b: BARS },
    l: GAP * 2 + (over ? SHEET : PANEL),
    r: GAP + (open && !over ? SHEET + GAP : 0),
    t: GAP + BAR + 18,
    b: GAP + TIME + 18,
  };
}

/** Canvas knows nothing of CSS variables, so read the tokens once and again when the theme changes. */
export function colours(near: Element): Colours {
  const [around, probe] = [document.createElement('i'), document.createElement('i')];
  probe.style.transition = 'none';
  around.append(probe);
  // Not inside the page: there the ink changes with the table.
  (near.ownerDocument ?? document).body.append(around);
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
  // These are only for shared pictures, which have milky glass in the dark too, because words about leaks are red.
  around.dataset.pale = 'true';
  probe.className = 'glass';
  const words = { ink: read('ink'), mute: read('mute'), warn: read('leak') };
  around.remove();
  return { ...found, ...words };
}
