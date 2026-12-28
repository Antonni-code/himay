import type { Tones } from '../dress.ts';

type Rgb = Tones['yarn'];

/** A colour in more or less light. Wool in its own shade is warm and not grey. */
export function lit([r, g, b]: Rgb, light: number, alpha = 1): string {
  const cool = Math.min(1, 0.8 + light * 0.2);
  const part = (value: number, by: number) => Math.round(Math.max(0, Math.min(1, value * light * by)) * 255);
  return `rgba(${part(r, 1)}, ${part(g, (1 + cool) / 2)}, ${part(b, cool)}, ${alpha})`;
}

export const mix = (a: Rgb, b: Rgb, much: number): Rgb =>
  a.map((value, at) => value + ((b[at] as number) - value) * much) as unknown as Rgb;

/** Shade on whatever lies there. */
export const shade = (alpha: number): string => `rgba(12, 9, 5, ${alpha})`;

const numbers = new WeakMap<Rgb, number>();
const words: string[] = [];
/** A small number for a colour, the same one for the same colour. For pictures that are kept, which every drop asks for. */
export function numberOf(tone: Rgb): number {
  let known = numbers.get(tone);
  if (known === undefined) {
    const word = tone.map((part) => part.toFixed(2)).join();
    known = words.indexOf(word);
    if (known < 0) known = words.push(word) - 1;
    numbers.set(tone, known);
  }
  return known;
}
