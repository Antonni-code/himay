import { type Edges, sides } from './sides.ts';
import type { Box, Bundle, Colours } from './types.ts';

/** What a place costs where another name or somebody's drops are already. Rather no name than one that covers those. */
const TAKEN = 40;
/** What a name that can be left out may cost: about two threads behind it. */
const SPARE = 9;
/** A name stays where it is until another place is clearly better, or it would jump to and fro. */
const STAYS = 1.6;
/** How quickly a name follows a small change of its place, and how quickly it appears. */
const GOES = 11;
const APPEARS = 6;
const LEAVES = 4;

type Spoken = {
  name: string;
  value: string;
  /** Its drops, which side of them it belongs on, and which way is away from the yarn. */
  box: Edges;
  side: Bundle['label'];
  outwards: number;
  colour: string;
  alpha: number;
  /** Rather left out than written over threads. */
  spare?: boolean;
};
/** `x` and `y` are how far it is from the middle of its drops, so that it goes where they go. */
type Kept = { x: number; y: number; side: number; shown: number; used: boolean };

/** Writes names next to bundles, off the threads, without letting two of them overlap or leave the canvas. */
export function createLabels(g: CanvasRenderingContext2D, colours: () => Colours, room: () => Box) {
  let taken: Edges[] = [];
  /** Places on threads, x and y after each other, and those of them that are near one name. Thousands for every picture. */
  let threads = new Float32Array(4000);
  let near = new Float32Array(4000);
  let told = 0;
  let kept = new Map<string, Kept>();
  let [passed, moves]: [number | null, boolean] = [null, false];
  const widths = new Map<string, number>();
  const measure = (font: string, text: string): number => {
    const key = font + text;
    let width = widths.get(key);
    if (width === undefined) {
      g.font = font;
      width = g.measureText(text).width;
      if (widths.size > 2000) widths.clear();
      widths.set(key, width);
    }
    return width;
  };

  /** In this font every character is as wide as the next. The numbers change with every thread, their widths do not. */
  const digits = (font: string, text: string): number => measure(font, '0') * text.length;

  /** The best place for a name. Null where everything is full. */
  const choose = ({ box, side, outwards, spare }: Spoken, wide: number, before = -1) => {
    const { w, h, l, r, t, b } = room();
    const [left, top, right, bottom] = [box[0] - wide - 20, box[1] - 60, box[2] + wide + 20, box[3] + 60];
    let close = 0;
    for (let i = 0; i < told; i += 2) {
      const x = threads[i] as number;
      const y = threads[i + 1] as number;
      if (x < left || x > right || y < top || y > bottom) continue;
      near[close++] = x;
      near[close++] = y;
    }
    let best: { x: number; y: number; side: number } | null = null;
    let least = spare ? SPARE : TAKEN / 2;
    // Plain loops: this runs thousands of times for every picture, and may leave nothing behind to clear away.
    for (const [at, one] of sides(box, wide, side, outwards).entries()) {
      const x = Math.max(l - 6, Math.min(w - r + 6 - wide, one.x));
      const y = Math.max(t + 14, Math.min(h - b - 20, one.y));
      let cost = one.cost - (at === before ? STAYS : 0);
      for (let i = 0; i < taken.length; i++) {
        const its = taken[i] as Edges;
        if (x < its[2] && x + wide > its[0] && y - 13 < its[3] && y + 21 > its[1]) cost += TAKEN;
      }
      for (let i = 0; i < close && cost < least; i += 2) {
        const px = near[i] as number;
        const py = near[i + 1] as number;
        if (px > x - 5 && px < x + wide + 5 && py > y - 16 && py < y + 24) cost++;
      }
      if (cost >= least) continue;
      least = cost;
      best = { x, y, side: at };
    }
    return best;
  };

  return {
    /** Before every picture. `seconds` is null when nothing may travel. */
    clear(seconds: number | null) {
      [taken, told, passed, moves] = [[], 0, seconds, false];
      kept = new Map([...kept].filter(([, one]) => one.used));
      for (const one of kept.values()) one.used = false;
    },
    /** True while a name is on its way to a new place. */
    moves: () => moves,
    /** Drops that a name must not cover. */
    avoid(edges: Edges) {
      taken.push(edges);
    },
    /** A place on a thread, which a name keeps off if it can. */
    thread(x: number, y: number) {
      if (told + 2 > threads.length) {
        const more = new Float32Array(threads.length * 2);
        more.set(threads);
        [threads, near] = [more, new Float32Array(more.length)];
      }
      threads[told++] = x;
      threads[told++] = y;
    },
    forget: () => widths.clear(),
    write(spoken: Spoken) {
      const { name, value, colour, alpha } = spoken;
      const { sans, mono, bg } = colours();
      const [big, small] = [`500 14px ${sans}`, `13px ${mono}`];
      const wide = Math.max(measure(big, name), digits(small, value));
      const before = kept.get(name);
      const to = choose(spoken, wide, before?.side);
      if (!to) return;
      taken.push([to.x, to.y - 13, to.x + wide, to.y + 21]);
      const [cx, cy] = [(spoken.box[0] + spoken.box[2]) / 2, (spoken.box[1] + spoken.box[3]) / 2];
      const [goalX, goalY] = [to.x - cx, to.y - cy];
      const now = before ?? { x: goalX, y: goalY, side: to.side, shown: 0, used: true };
      // It does not travel through its own drops to another side of them. It fades out here and comes back there.
      const leaves = now.side !== to.side && passed !== null && now.shown > 0;
      if (now.side !== to.side && !leaves) [now.x, now.y, now.side] = [goalX, goalY, to.side];
      if (!leaves) {
        const near = passed === null ? 1 : 1 - Math.exp(-passed * GOES);
        [now.x, now.y] = [now.x + (goalX - now.x) * near, now.y + (goalY - now.y) * near];
      }
      const change = (passed ?? 1) * (leaves ? -LEAVES : APPEARS);
      [now.shown, now.used] = [Math.max(0, Math.min(1, now.shown + change)), true];
      kept.set(name, now);
      if (Math.abs(goalX - now.x) + Math.abs(goalY - now.y) > 0.3 || now.shown < 1) moves = true;
      else [now.x, now.y] = [goalX, goalY];
      const [x, y] = [cx + now.x, cy + now.y];
      g.textAlign = 'left';
      g.lineWidth = 5;
      g.lineJoin = 'round';
      g.strokeStyle = bg;
      g.fillStyle = colour;
      g.globalAlpha = alpha * now.shown;
      g.font = big;
      g.strokeText(name, x, y);
      g.fillText(name, x, y);
      g.font = small;
      g.strokeText(value, x, y + 17);
      g.globalAlpha = alpha * now.shown * 0.8;
      g.fillText(value, x, y + 17);
      g.globalAlpha = 1;
    },
    /** The small sheet that follows the pointer or the keyboard. */
    tag(name: string, value: string, x: number, y: number) {
      const { sans, mono, bg, ink } = colours();
      const [big, small] = [`500 14px ${sans}`, `13px ${mono}`];
      const wide = Math.max(measure(big, name), measure(small, value)) + 20;
      const left = Math.max(room().l - 6, Math.min(room().w - room().r + 6 - wide, x - wide / 2));
      const bottom = y < 56 ? y + 80 : y;
      g.fillStyle = ink;
      g.fillRect(left, bottom - 44, wide, 44);
      g.fillStyle = bg;
      g.textAlign = 'left';
      g.font = big;
      g.fillText(name, left + 10, bottom - 26);
      g.font = small;
      g.fillText(value, left + 10, bottom - 9);
    },
  };
}

export type Labels = ReturnType<typeof createLabels>;
