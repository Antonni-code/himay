import type { Rgb } from '../types.ts';

export const css = ([r, g, b]: Rgb, by = 1) =>
  `rgb(${[r, g, b].map((v) => Math.round(255 * Math.min(1, v * by) ** (1 / 2.2))).join(' ')})`;

type Line = (colour: string, width: number, out: number, dash: number[], shift: number) => void;
/** Three plies twisted round each other: short strokes side by side, each a little further along than the last. */
export function plies(line: Line, dye: Rgb, light: number, thick: number, at: number): void {
  const [steps, long] = [thick > 14 ? 9 : thick > 9 ? 5 : 3, thick * 0.75];
  const wide = 0.86 / steps;
  for (let k = 0; k < steps; k++) {
    const out = (k + 0.5) * wide - 0.43;
    const shift = at + out * thick * 0.93;
    line(css(dye, 0.34 * light), thick * wide * 1.15, out, [thick * 0.14, long - thick * 0.14], shift);
    // Every ply catches the lamp in its middle.
    if (thick > 5 && Math.abs(out) < 0.3)
      line(
        css(dye, 1.35 * light),
        thick * wide,
        out,
        [thick * 0.26, long - thick * 0.26],
        shift - thick * 0.32,
      );
  }
}
