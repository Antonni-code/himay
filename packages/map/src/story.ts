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

/** Drawn at this size and enlarged, so words stay as large as they are on a phone. */
export const SCALE = 2.5;
export const SHAPES = {
  // Below and beside a video, apps lay their own buttons. Nothing to read goes there.
  picture: { w: 432, h: 540, edge: 14, top: 40, foot: 14 },
  video: { w: 432, h: 768, edge: 18, top: 84, foot: 122 },
} as const;

/** Between the edge of the cloth and its words. */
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

/** A piece of cloth with a seam, which holds the findings, and what room that leaves for the table. */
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
  const box: Box = { ...open, b: h - card.y - 6 };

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
    /** `since` counts seconds of the load, `told` those since it ended. The cloth comes up then. */
    draw(clock: string, seen: number, since: number, told: number) {
      g.textBaseline = 'alphabetic';
      g.textAlign = 'left';
      write('himay', edge + 8, top, `900 21px ${c.sans}`, c.type);
      g.textAlign = 'right';
      write(story.title, w - edge - 8, top, `650 14px ${c.sans}`, c.type);
      const up = ease((told + 0.1) / 0.6);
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
      const at = card.y + (1 - up) * (h - card.y + 10);
      g.save();
      g.translate(0, at - card.y);
      g.shadowColor = 'rgb(0 0 30 / 35%)';
      g.shadowBlur = 60;
      g.shadowOffsetY = 26;
      g.fillStyle = c.cloth;
      g.beginPath();
      g.roundRect(card.x, card.y, card.w, card.h, 24);
      g.fill();
      g.shadowColor = 'transparent';
      g.strokeStyle = c.ink;
      g.globalAlpha = 0.26;
      g.lineWidth = 1.8;
      g.setLineDash([6, 4.5]);
      g.beginPath();
      g.roundRect(card.x + 7, card.y + 7, card.w - 14, card.h - 14, 18);
      g.stroke();
      g.setLineDash([]);
      g.globalAlpha = 1;
      tell(main, ease((told - 0.25) / 0.5));
      for (const [n, each] of rest.entries()) tell(each, ease((told - 0.8 - n * 0.3) / 0.5));
      for (const each of [facts, note]) tell(each, ease((told - 0.6) / 0.5), c.mute);
      g.restore();
    },
  };
}
