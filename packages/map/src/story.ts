import type { Rect } from './panes.ts';
import type { Box, Colours } from './types.ts';

/** Words of a shared picture or video. Everything in here has to be fit for anyone to read. */
export type Story = {
  title: string;
  /** What stands on the table for the site itself. */
  host: string;
  findings: { text: string; red: boolean }[];
  requests: number;
  bytes: string;
  services: number;
  note: string;
};
export type Shape = 'picture' | 'video';

/** How round the glass is. */
export const ROUND = 26;
/** Drawn at this size and enlarged, so words stay as large as they are on a phone. */
export const SCALE = 2.5;
export const SHAPES = {
  // Below and beside a video, apps lay their own buttons. Nothing to read goes there.
  picture: { w: 432, h: 540, edge: 14, top: 40, foot: 14 },
  video: { w: 432, h: 768, edge: 18, top: 84, foot: 122 },
} as const;

/** Between the edge of the glass and its words. */
const PAD = 22;

type Line = { text: string; y: number };
type Block = { lines: Line[]; font: string; red: boolean };

const ease = (at: number) => 1 - (1 - Math.max(0, Math.min(1, at))) ** 3;

/** Breaks a sentence into lines. A word that is wider than the line gets one of its own. */
function wrap(g: CanvasRenderingContext2D, text: string, font: string, width: number): string[] {
  g.font = font;
  const lines = [''];
  for (const word of text.split(' ')) {
    const longer = `${lines.at(-1)} ${word}`.trim();
    if (lines.at(-1) && g.measureText(longer).width > width) lines.push(word);
    else lines[lines.length - 1] = longer;
  }
  return lines;
}

/** The same number of lines, but none much shorter than the others. */
function balance(g: CanvasRenderingContext2D, text: string, font: string, width: number): string[] {
  let lines = wrap(g, text, font, width);
  for (let less = width - 8; less > width * 0.5; less -= 8) {
    const next = wrap(g, text, font, less);
    if (next.length > lines.length) break;
    lines = next;
  }
  return lines;
}

/** A pane of milky glass that holds the findings, and what room that leaves for the table. */
export function createStory(g: CanvasRenderingContext2D, shape: Shape, story: Story, c: Colours) {
  const { w, h, edge, top, foot } = SHAPES[shape];
  const [left, width] = [edge + PAD, w - (edge + PAD) * 2];
  const [first, ...others] = story.findings;
  const said = first?.text ?? 'None of our checks found a problem.';
  let y = 0;
  const block = (text: string, size: string, high: number, before: number, red: boolean): Block => {
    y += before;
    const font = `${size} ${c.sans}`;
    const lines = balance(g, text, font, width).map((line) => {
      y += high;
      return { text: line, y };
    });
    return { lines, font, red };
  };
  const main = block(said, '820 25px', 26, 12, first?.red ?? false);
  const rest = others.map(({ text, red }) => block(text, '600 15px', 18, 9, red));
  const services = `${story.services} outside ${story.services === 1 ? 'service' : 'services'}`;
  const facts = block(
    `${story.requests.toLocaleString('en')} things loaded · ${story.bytes} · ${services}`,
    '500 13px',
    17,
    12,
    false,
  );
  const note = block(story.note, '500 13px', 17, 0, false);
  const high = y + PAD;
  const card = { x: edge, y: h - foot - high, w: w - edge * 2, h: high };
  const ball = h * 0.56;
  /** The table with the whole ball above its words, then before the findings come, and after. */
  const start: Box = {
    w,
    h,
    l: 0,
    r: 0,
    t: top + 6,
    b: h - ball,
    words: { l: edge, r: w - edge, t: ball + 8, b: ball + h * 0.19 },
  };
  const open: Box = { w, h, l: 8, r: 8, t: top + 12, b: foot + 26 };
  // The loose end of the ball lies under the glass, so there is something to see through it.
  const tail: Box['tail'] = [
    [-60, card.y + high * 0.9],
    [w * 0.2, card.y + high * 0.62],
    [w * 0.5, card.y + high * 0.76],
    [w * 0.86, card.y + high * 0.56],
    [w * 0.8, card.y + high * 0.16],
    [w * 0.62, card.y - 40],
    [w * 0.5, card.y - 160],
  ];
  const box: Box = { ...open, b: h - card.y - 6, under: { l: 0, r: 0, t: 0, b: 44 }, tail };
  /** How far the glass still has to rise, `told` seconds after the load has ended. */
  const risen = (told: number) => ease((told + 0.1) / 0.6);
  const slide = (told: number) => (1 - risen(told)) * (h - card.y + 10);

  const write = (text: string, x: number, at: number, font: string, colour: string, alpha = 1) => {
    if (alpha <= 0) return;
    g.font = font;
    g.fillStyle = colour;
    g.globalAlpha = alpha;
    g.fillText(text, x, at);
    g.globalAlpha = 1;
  };
  const tell = ({ lines, font, red }: Block, shown: number, colour = c.ink) => {
    for (const { text, y: at } of lines)
      write(text, left, card.y + at + (1 - shown) * 8, font, red ? c.warn : colour, shown);
  };

  return {
    start,
    open,
    box,
    /** Where the glass is. Nothing before it comes up. */
    pane: (told: number): Rect | null => (risen(told) > 0 ? { ...card, y: card.y + slide(told) } : null),
    /** `since` counts seconds of the load, `told` those since it ended. The words come up with the glass. */
    draw(clock: string, seen: number, since: number, told: number) {
      g.textBaseline = 'alphabetic';
      g.textAlign = 'left';
      write('himay', edge + 8, top, `900 21px ${c.sans}`, c.type);
      g.textAlign = 'right';
      write(story.title, w - edge - 8, top, `650 14px ${c.sans}`, c.type);
      const up = risen(told);
      const word = `${seen.toLocaleString('en')} ${seen === 1 ? 'file' : 'files'} · ${clock}`;
      g.textAlign = 'center';
      write(
        word,
        w / 2,
        h - foot + (shape === 'video' ? 0 : -8),
        `800 17px ${c.sans}`,
        c.type,
        seen ? ease((since - 0.9) / 0.4) * (1 - up * 3) : 0,
      );
      g.textAlign = 'left';
      if (up <= 0) return;
      g.save();
      g.translate(0, slide(told));
      tell(main, ease((told - 0.25) / 0.5));
      for (const [n, each] of rest.entries()) tell(each, ease((told - 0.8 - n * 0.3) / 0.5));
      for (const each of [facts, note]) tell(each, ease((told - 0.6) / 0.5), c.mute);
      g.restore();
    },
  };
}
