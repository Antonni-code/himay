import type { Box, Colours } from './types.ts';

type Edges = [number, number, number, number];
type Align = 'left' | 'right' | 'center';

/** Writes names next to bundles without letting two of them overlap or leave the canvas. */
export function createLabels(g: CanvasRenderingContext2D, colours: () => Colours, room: () => Box) {
  let taken: Edges[] = [];
  let shunned: Edges[] = [];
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

  return {
    clear() {
      taken = [];
      shunned = [];
    },
    /** Marks a name must not cover. */
    avoid(edges: Edges) {
      taken.push(edges);
    },
    /** Marks a name keeps off if there is room beside them. */
    shun(edges: Edges) {
      shunned.push(edges);
    },
    forget: () => widths.clear(),
    write(name: string, value: string, x: number, y: number, align: Align, colour: string, alpha: number) {
      const { sans, mono, bg } = colours();
      const { w, h, l, r, t, b } = room();
      const [big, small] = [`500 14px ${sans}`, `13px ${mono}`];
      const wide = Math.max(measure(big, name), digits(small, value));
      const shift = align === 'left' ? 0 : align === 'right' ? -wide : -wide / 2;
      const left = Math.max(l - 6, Math.min(w - r + 6 - wide, x + shift));
      const place = (all: Edges[]): number | null => {
        let top = Math.max(t + 14, Math.min(h - b - 20, y));
        const hits = () =>
          all.some(([x1, y1, x2, y2]) => left < x2 && left + wide > x1 && top - 13 < y2 && top + 21 > y1);
        for (let tries = 0; tries < 3 && hits(); tries++) top += y < h / 2 ? -12 : 12;
        return hits() || top < 14 || top > h - b ? null : top;
      };
      const top = (shunned.length ? place([...taken, ...shunned]) : null) ?? place(taken);
      if (top === null) return;
      taken.push([left, top - 13, left + wide, top + 21]);
      const at = left - shift;
      g.textAlign = align;
      g.lineWidth = 5;
      g.lineJoin = 'round';
      g.strokeStyle = bg;
      g.fillStyle = colour;
      g.globalAlpha = alpha;
      g.font = big;
      g.strokeText(name, at, top);
      g.fillText(name, at, top);
      g.font = small;
      g.strokeText(value, at, top + 17);
      g.globalAlpha = alpha * 0.8;
      g.fillText(value, at, top + 17);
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
