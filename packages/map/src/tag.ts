import type { Box, Colours } from './types.ts';

/** What the sheet says, the colour of the yarn it speaks of, and the drop it stands over. */
export type Said = { name: string; value: string; dye: string; x: number; y: number; r: number };

const [HIGH, ROUND, SIDE, DOT] = [48, 15, 14, 4.5];
/** Pixels between it and its drop. */
const APART = 12;
/** How soon it appears, goes, and follows to the next drop. */
const [COMES, GOES, FOLLOWS] = [16, 13, 19];

/**
 * The small sheet that says what is under the pointer or the keyboard. It is there at once, and glides from one drop to the
 * next instead of blinking.
 */
export function createTag(g: CanvasRenderingContext2D, colours: () => Colours, room: () => Box) {
  let said: Said | null = null;
  let [x, y, wide, shown] = [0, 0, 0, 0];

  /** Draws it for this picture. `seconds` is null when nothing may travel. True while it is on its way. */
  return (next: Said | null, seconds: number | null): boolean => {
    const eased = (soon: number) => (seconds === null ? 1 : 1 - Math.exp(-seconds * soon));
    said = next ?? said;
    if (!said) return false;
    const { sans, mono, sheet, ink, mute } = colours();
    const [big, small] = [`500 14px ${sans}`, `13px ${mono}`];
    let moves = false;
    if (next) {
      g.font = big;
      const long = g.measureText(next.name).width + DOT * 2 + 7;
      g.font = small;
      const goalWide = Math.max(long, g.measureText(next.value).width) + SIDE * 2;
      const { w, l, r } = room();
      const goalX = Math.max(l - 6 + goalWide / 2, Math.min(w - r + 6 - goalWide / 2, next.x));
      const over = next.y - next.r - APART;
      const goalY = over - HIGH < 8 ? next.y + next.r + APART + HIGH : over;
      const near = shown < 0.02 ? 1 : eased(FOLLOWS);
      [x, y, wide] = [x + (goalX - x) * near, y + (goalY - y) * near, wide + (goalWide - wide) * near];
      moves = Math.abs(goalX - x) + Math.abs(goalY - y) + Math.abs(goalWide - wide) > 0.3;
    }
    const goal = next ? 1 : 0;
    shown += (goal - shown) * eased(next ? COMES : GOES);
    if (Math.abs(goal - shown) < 0.01) shown = goal;
    if (!shown) {
      said = null;
      return false;
    }
    g.save();
    g.globalAlpha = shown;
    // It grows out of its drop.
    const size = 0.94 + 0.06 * shown;
    g.translate(x, y + (1 - shown) * 6);
    g.scale(size, size);
    const dots = g.getTransform().a;
    g.beginPath();
    g.roundRect(-wide / 2, -HIGH, wide, HIGH, ROUND);
    [g.shadowColor, g.shadowBlur, g.shadowOffsetY] = ['rgb(0 0 0 / 0.3)', 26 * dots, 8 * dots];
    g.fillStyle = sheet;
    g.fill();
    g.shadowColor = 'transparent';
    [g.strokeStyle, g.lineWidth] = [ink, 1];
    g.globalAlpha = shown * 0.12;
    g.stroke();
    g.globalAlpha = shown;
    const left = -wide / 2 + SIDE;
    g.beginPath();
    g.arc(left + DOT, -HIGH + 18, DOT, 0, Math.PI * 2);
    g.fillStyle = said.dye;
    g.fill();
    g.textAlign = 'left';
    [g.fillStyle, g.font] = [ink, big];
    g.fillText(said.name, left + DOT * 2 + 7, -HIGH + 23);
    [g.fillStyle, g.font] = [mute, small];
    g.fillText(said.value, left, -HIGH + 39);
    g.restore();
    return moves || shown !== goal;
  };
}
