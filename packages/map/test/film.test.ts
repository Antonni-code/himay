import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { DYES } from '../src/dye.ts';
import { type Colours, createFilm, type Mark, SHAPES, type Shape } from '../src/index.ts';
import { layout } from '../src/layout.ts';

const colours: Colours = {
  bg: 'b',
  ink: 'i',
  mute: 'm',
  acc: 'a',
  leak: 'l',
  yarn: 'y',
  sheet: 'h',
  sans: 's',
  mono: 'o',
  dyes: Array.from({ length: DYES }, () => 'd'),
};
const marks = Array.from({ length: 30 }, (_, n): Mark => {
  const self = n % 3 === 0;
  return {
    id: `r${n}`,
    owner: self ? 'This site' : `Service ${n % 4}`,
    self,
    bytes: n * 900,
    start: n * 30,
    end: n * 30 + 60,
    leak: n === 4 ? 'confirmed' : null,
    members: [`r${n}`],
    parent: n ? 'r0' : null,
  };
});
const story = {
  title: 'What one website really does',
  findings: [
    { text: 'An email address is sent to 2 outside services.', red: true },
    { text: 'One picture weighs 1.5 MB.', red: false },
  ],
  requests: 30,
  bytes: '1.5 MB',
  services: 3,
  note: 'Lab value, one load',
};

/** Writes down what is drawn, so two films can be compared and words can be found with their place. */
function canvas() {
  const log: string[] = [];
  const said: { text: string; x: number; y: number }[] = [];
  const g = new Proxy({} as Record<string, unknown>, {
    get: (known, name: string) => {
      if (name in known) return known[name];
      if (name === 'getTransform') return () => ({ a: 1, b: 0 });
      if (name === 'measureText') return (text: string) => ({ width: text.length * 9 });
      return (...given: unknown[]) => {
        log.push(`${name} ${given.map((one) => (typeof one === 'number' ? one.toFixed(3) : one)).join(' ')}`);
        if (name === 'fillText')
          said.push({ text: given[0] as string, x: given[1] as number, y: given[2] as number });
        if (name.endsWith('Gradient'))
          return { addColorStop: (...stop: unknown[]) => log.push(`stop ${stop.join(' ')}`) };
      };
    },
    set: (known, name: string, value) => {
      known[name] = value;
      return true;
    },
  });
  return { element: { width: 0, height: 0, getContext: () => g } as unknown as HTMLCanvasElement, log, said };
}
beforeAll(() => {
  vi.stubGlobal('document', { createElement: () => canvas().element });
  vi.stubGlobal(
    'ImageData',
    class {
      data: Uint8ClampedArray;
      constructor(w: number, h: number) {
        this.data = new Uint8ClampedArray(w * h * 4);
      }
    },
  );
});
afterAll(() => vi.unstubAllGlobals());

const film = async (shape: Shape) => {
  const { element, log, said } = canvas();
  const made = await createFilm(element, {
    shape,
    marks,
    story,
    colours,
    solve: async (input) => layout(input),
  });
  return { made, element, log, said };
};

it('makes the same video every time, whatever the speed of the computer', async () => {
  const [one, two] = [await film('video'), await film('video')];
  for (const each of [one, two]) while (each.made.step(1 / 30));
  expect(one.log).toEqual(two.log);
  expect([one.element.width, one.element.height]).toEqual([1080, 1920]);
  expect(one.made.seconds).toBeGreaterThan(6);
  expect(one.made.seconds).toBeLessThan(15);
}, 60_000);

it('ends with the findings, inside the edges, and clear of what apps lay over a video', async () => {
  for (const shape of ['picture', 'video'] as const) {
    const { made, said } = await film(shape);
    said.length = 0;
    made.end();
    const words = said.map(({ text }) => text).join(' ');
    for (const { text } of story.findings) expect(words).toContain(text);
    expect(words).toContain('30 things loaded · 1.5 MB · 3 outside services');
    const { h, foot, top } = SHAPES[shape];
    for (const { y } of said) {
      expect(y).toBeGreaterThanOrEqual(top);
      expect(y).toBeLessThanOrEqual(h - foot);
    }
  }
});
