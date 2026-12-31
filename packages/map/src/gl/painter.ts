import type { Glass } from '../glass.ts';
import type { Ink } from '../ink.ts';
import type { View } from '../look.ts';
import type { Pin } from '../pins.ts';
import { skinOf } from '../skin.ts';
import { strandsOf } from '../strands.ts';
import type { Table } from '../table.ts';
import type { Loose } from '../tail.ts';
import { type Colours, linear, type Rgb, spunIn } from '../types.ts';
import { clamp, mix, norm, type V3 } from '../vec.ts';
import { YARN } from '../wind.ts';
import { createEngine } from './engine.ts';
import type { Picture, Thing } from './scene.ts';
import { createPins, createThreads, createWool, PIECES } from './wool.ts';

/** How many loose yarns there can be. Companies after that have balls without one. */
const ROWS = 160;
const SUN = norm([-0.55, 0.62, 0.56]);
const HEAD: Rgb = [0.92, 0.9, 0.84];

export type Scene = {
  table: Table;
  view: View;
  ink: Ink;
  colours: Colours;
  /** The colour that the table has just now, and from 0 to 1 how pale that is. */
  paper: Rgb;
  tone: number;
  pins: Pin[];
  /** The loose end of the big ball. */
  tail: Loose | null;
  faced: string | null;
  /** Somebody looks at leaks, so those that are only possible show too. */
  leaks: boolean;
  /** Seconds, while something runs along the yarn. Otherwise null. */
  clock: number | null;
};

/** Everything a colour turns into for the shaders, once for each set of colours. */
const mixed = new WeakMap<Colours, { dyes: Rgb[]; wool: Rgb; leak: Rgb }>();
function paintsOf(colours: Colours) {
  const old = mixed.get(colours);
  if (old) return old;
  const dyes = colours.dyes.map(spunIn);
  const [wool, leak] = [linear(colours.wool), linear(colours.leak)];
  const made = { dyes, wool, leak };
  mixed.set(colours, made);
  return made;
}

/** Draws the table with the graphics card. Null where the browser has no WebGL2. */
export function createPainter(canvas: HTMLCanvasElement, any = false) {
  const engine = createEngine(canvas, any);
  if (!engine) return null;
  const { gl } = engine;
  const [wool, threads, needles] = [createWool(engine), createThreads(engine, ROWS), createPins(engine)];
  const letters = gl.createTexture();
  let printed = '';
  let [density, high] = [1, 1];

  const print = (ink: Ink) => {
    const now = `${ink.version()}`;
    if (now === printed) return;
    printed = now;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, letters);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, ink.canvas);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    for (const key of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, key, gl.CLAMP_TO_EDGE);
  };

  return {
    size(w: number, h: number, ratio: number) {
      [density, high] = [ratio, h * ratio];
      engine.size(w * ratio, h * ratio);
    },
    /** Only the glass has moved: the table under it is still the last one. */
    glaze: (glass: Glass, tone: number) => engine.glaze(glass, tone, density),
    paint(scene: Scene, glass: Glass | null) {
      const { table, view, ink, colours, paper, tone, pins, faced, leaks, clock, tail } = scene;
      const { eye } = view;
      const { dyes, wool: raw, leak: red } = paintsOf(colours);
      print(ink);
      const things: Thing[] = [];
      const balls = table.balls();
      const pixels = (at: V3) => YARN * eye.see(at)[2] * density;
      const dyeOf = (dye: number) => (dye < 0 ? raw : (dyes[dye % dyes.length] as Rgb));

      const strands = strandsOf(table, tail).slice(0, ROWS);
      for (const [row, { points, dye, leak, dim, at, slide }] of strands.entries()) {
        threads.lay(row, points);
        const size = pixels(at);
        things.push({
          kind: threads.kind,
          count: PIECES,
          size: size > 5 ? 0 : 1,
          hair: true,
          textures: [['uPath', threads.texture]],
          values: {
            uRow: row,
            uYarn: YARN,
            uDye: leak === 'confirmed' ? red : dyeOf(dye),
            uRed: red,
            uPly: leak === 'possible' && leaks ? 1 : 0,
            uPulse: leak === 'confirmed' && clock !== null ? (clock * 46) % 64 : -1,
            uSlide: slide,
            uDim: dim,
          },
        });
      }
      for (const ball of balls) {
        if (!ball.self && !ball.cord) continue;
        const { r, tip, parted, sunk } = ball;
        const middle: V3 = [ball.x, ball.y, r + ball.up * 1.1];
        const leaking = ball.leak === 'confirmed' ? 1 : ball.leak && leaks ? 0.5 : 0;
        const top = ball.self ? (tail?.ring ?? null) : null;
        const { bands, off } = skinOf(ball, { own: dyeOf(ball.dye), dyes, red, leaking }, top);
        things.push({
          kind: wool,
          count: 1,
          size: 0,
          hair: true,
          values: {
            uC: middle,
            uR: r,
            uWide: (2 * YARN) / r,
            uBand: bands,
            uOff: off,
            uRise: off / ball.winding.threads + (top ? 1 : 0),
            uPixel: 1 / (eye.see(middle)[2] * density * r),
            uTip: [...tip, parted],
            uSunk: sunk,
            uRing: top ? 1 : 0,
            uRan: top?.ran ?? 0,
            uRed: red,
          },
        });
      }
      threads.send(strands.length);
      if (pins.length) {
        needles.send(pins, ({ mark, ball }) => ({
          colour: mark.leak === 'confirmed' || (mark.leak && leaks) ? red : HEAD,
          dim: mark.id === faced ? 0 : ball.dim * 0.8,
        }));
        for (const kind of [needles.needles, needles.heads])
          things.push({ kind, count: pins.length, size: 0, values: {} });
      }

      const { on, area, colour } = ink.now();
      const lamp = colours.dark ? 0.8 : 1;
      const picture: Picture = {
        eye,
        things,
        paper,
        light: {
          sun: SUN,
          sunC: [2.9 * lamp, 2.7 * lamp, 2.4 * lamp],
          sky: [0.7 * lamp, 0.72 * lamp, 0.86 * lamp],
          floor: [paper[0] * 0.8 + 0.06, paper[1] * 0.8 + 0.06, paper[2] * 0.8 + 0.06],
          soft: mix(0.2, 0.3, clamp(view.wide / 60)),
          at: view.at,
          wide: view.wide,
        },
        ink: { texture: letters, area: [...area], on, colour: linear(colour) },
        focus: view.focus,
        blur: (view.blur * high) / 1100,
        gain: 0.62,
        corner: colours.dark ? 0.75 : 0.5,
      };
      engine.paint(picture, glass, tone, density);
    },
    /** Waits until the graphics card is really done. */
    done() {
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    },
    free() {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
export type Painter = NonNullable<ReturnType<typeof createPainter>>;
