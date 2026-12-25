import type { Box, Colours } from './types.ts';

/** Words of a shared picture or video. Everything in here has to be fit for anyone to read. */
export type Story = {
  title: string;
  findings: { text: string; red: boolean }[];
  requests: number;
  bytes: string;
  services: number;
  note: string;
};
export type Shape = 'picture' | 'video';

/** Drawn at this size and enlarged, so words and marks stay as large as they are on a phone. */
export const SCALE = 2.5;
export const SHAPES = {
  // Below and beside a video, apps lay their own buttons. Nothing to read goes there.
  picture: { w: 432, h: 540, edge: 26, top: 40, foot: 24 },
  video: { w: 432, h: 768, edge: 30, top: 84, foot: 134 },
} as const;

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

/** Works out where the words go, and what room that leaves for the map. */
export function createStory(g: CanvasRenderingContext2D, shape: Shape, story: Story, c: Colours) {
  const { w, h, edge, top, foot } = SHAPES[shape];
  const width = w - edge * 2;
  const [first, ...others] = story.findings;
  const block = (text: string, font: string, high: number, y: number, red: boolean): Block => ({
    lines: balance(g, text, font, width).map((line, at) => ({ text: line, y: y + at * high })),
    font,
    red,
  });
  const main = block(
    first?.text ?? 'None of our checks found a problem.',
    `600 29px ${c.sans}`,
    33,
    top + 42,
    first?.red ?? false,
  );
  const headEnd = main.lines.at(-1)?.y ?? top;
  const brand = h - foot;
  const factsAt = brand - 34;
  let y = factsAt - 26;
  const rest: Block[] = [];
  for (const { text, red } of [...others].reverse()) {
    const font = `500 16px ${c.sans}`;
    const lines = wrap(g, text, font, width).length;
    rest.unshift(block(text, font, 20, y - (lines - 1) * 20, red));
    y -= lines * 20 + 8;
  }
  const box: Box = { w, h, l: edge, r: edge, t: headEnd + 18, b: h - y + 8 };

  const write = (text: string, x: number, at: number, font: string, colour: string, alpha: number) => {
    if (alpha <= 0) return;
    g.font = font;
    g.fillStyle = colour;
    g.globalAlpha = alpha;
    g.fillText(text, x, at);
    g.globalAlpha = 1;
  };
  const tell = ({ lines, font, red }: Block, shown: number) => {
    for (const { text, y: at } of lines)
      write(text, edge, at + (1 - shown) * 10, font, red ? c.leak : c.ink, shown);
  };

  return {
    box,
    /** `told` counts seconds since the load ended. Before that, the clock stands where the finding will be. */
    draw(clock: string, seen: number, told: number) {
      g.textAlign = 'left';
      write(story.title, edge, top, `500 15px ${c.sans}`, c.mute, 1);
      const gone = ease(told / 0.3);
      write(clock, edge, top + 46, `500 40px ${c.mono}`, c.ink, 1 - gone);
      write(
        `${seen.toLocaleString('en')} ${seen === 1 ? 'request' : 'requests'}`,
        edge,
        top + 70,
        `15px ${c.mono}`,
        c.mute,
        1 - gone,
      );
      tell(main, ease((told - 0.25) / 0.5));
      for (const [at, each] of rest.entries()) tell(each, ease((told - 0.9 - at * 0.35) / 0.5));
      const facts = `${story.requests.toLocaleString('en')} things loaded · ${story.bytes} · ${story.services} outside ${story.services === 1 ? 'service' : 'services'}`;
      write(facts, edge, factsAt, `13px ${c.mono}`, c.ink, ease((told - 0.6) / 0.5));
      g.fillStyle = c.ink;
      g.globalAlpha = 0.18;
      g.fillRect(edge, brand - 21, width, 1);
      g.globalAlpha = 1;
      write('himay', edge, brand, `600 17px ${c.sans}`, c.ink, 1);
      g.textAlign = 'right';
      write(story.note, w - edge, brand, `13px ${c.sans}`, c.mute, 1);
      g.textAlign = 'left';
    },
  };
}
