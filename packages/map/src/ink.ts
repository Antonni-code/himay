import type { Rows } from './look.ts';
import { soft } from './vec.ts';

/** Words on the table. Every line is as wide as there is room for. */
export type Words = {
  lines: string[];
  small?: string;
  /** Where they stand: from 0 at the top of their place to 1 at its foot, and how much of its height they may take. */
  at: number;
  room: number;
  /** The first line stands at the top and the last one at the foot, with room for a ball between them. */
  apart?: boolean;
};

/** From wide to narrow. */
const FACES = ['expanded', 'semi-expanded', 'normal', 'semi-condensed', 'condensed'];
/** How high capitals are, as a part of the size of the letters. */
const CAPS = 0.73;

/** The letters to print with, and their colour. */
export type Hue = { sans: string; type: string };
type Set = { line: string; face: string; size: number };

/** Sets each line in the width of letters that uses the room best. */
export function print(g: CanvasRenderingContext2D, { lines, small, at, room, apart }: Words, hue: Hue): void {
  const { sans, type } = hue;
  const { width: w, height: h } = g.canvas;
  g.clearRect(0, 0, w, h);
  if (!lines.length) return;
  const font = (face: string, size: number) => `900 ${face} ${size}px ${sans}`;
  const foot = small ? w * (w > h ? 0.03 : 0.06) : 0;
  const high = h - foot * 1.4;
  const each = (high * room) / lines.length;
  const set = lines.map((line) => {
    let best: Set | null = null;
    for (const face of FACES) {
      g.font = font(face, 200);
      const size = Math.min((200 * w * 0.965) / g.measureText(line).width, (each * 0.99) / CAPS);
      if (!best || size > best.size * 1.04) best = { line, face, size };
    }
    return best as Set;
  });
  const taken = set.reduce((sum, { size }) => sum + size * CAPS, 0);
  const gap = apart && set.length > 1 ? (high * 0.93 - taken) / (set.length - 1) : h * 0.022;
  let y = (high - taken - gap * (set.length - 1)) * at;
  g.fillStyle = type;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  for (const { line, face, size } of set) {
    g.font = font(face, size);
    y += size * CAPS;
    g.fillText(line, w / 2, y);
    y += gap;
  }
  if (!small) return;
  g.font = `700 ${foot}px ${sans}`;
  g.fillText(small, w / 2, y - gap + h * 0.022 + foot * 0.72);
}

/** Holds what is printed. Other words come once the old ones have faded, so nothing is ever set twice. */
export function createInk(canvas: HTMLCanvasElement = document.createElement('canvas')) {
  const g = canvas.getContext('2d') as CanvasRenderingContext2D;
  let wanted: Words = { lines: [], at: 0.5, room: 1 };
  let [key, shown] = ['', ''];
  let [on, version] = [0, 0];
  let place: Rows = [0, 0, 1, 1];
  let colour = '';
  const set = (area: Rows, hue: Hue) => {
    place = area;
    colour = hue.type;
    const ratio = area[2] / area[3];
    canvas.width = ratio > 1 ? 2048 : 1100;
    canvas.height = Math.round(canvas.width / ratio);
    print(g, wanted, hue);
    shown = key;
    version++;
  };
  return {
    canvas,
    /** Goes up whenever other words are on the canvas. */
    version: () => version,
    say(words: Words) {
      wanted = words;
      key = JSON.stringify(words);
    },
    /** The letters have arrived, or the window has another shape. */
    again() {
      shown = '';
    },
    /** Sets them anew once their place has changed so much that they would not fit any more. */
    fit(area: Rows) {
      if (on === 1 && area.some((v, n) => Math.abs(v - (place[n] as number)) > area[2] * 0.03)) shown = '';
    },
    /** `area` is for the words to come: those that are there stay where they are. Says if anything changes. */
    step(dt: number | null, area: Rows, hue: Hue): boolean {
      const other = key !== shown;
      if (dt === null) {
        if (other || area.some((v, n) => Math.abs(v - (place[n] as number)) > 0.5)) set(area, hue);
        on = 1;
        return false;
      }
      const from = on;
      on = Math.max(0, Math.min(1, on + (other ? -8 : 4.5) * dt));
      if (other && !on) set(area, hue);
      return on !== from || other;
    },
    now: () => ({ on: soft(0, 1, on), area: place, colour }),
  };
}
export type Ink = ReturnType<typeof createInk>;
