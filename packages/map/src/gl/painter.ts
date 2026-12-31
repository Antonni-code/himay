import type { Glass } from '../glass.ts';
import type { Ink } from '../ink.ts';
import type { View } from '../look.ts';
import type { Pin } from '../pins.ts';
import { strandsOf } from '../strands.ts';
import type { Table } from '../table.ts';
import { type Colours, linear, type Rgb } from '../types.ts';
import { clamp, mix, norm, type V3 } from '../vec.ts';
import { goneAt, STEP, shown, YARN } from '../wind.ts';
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
  tail: V3[] | null;
  faced: string | null;
  /** Somebody looks at leaks, so those that are only possible show too. */
  leaks: boolean;
  /** Seconds, while something runs along the yarn. Otherwise null. */
  clock: number | null;
};

/** Everything a colour turns into for the shaders, once for each set of colours. */
const mixed = new WeakMap<Colours, { dyes: Rgb[]; all: Float32Array; wool: Rgb; leak: Rgb }>();
function paintsOf(colours: Colours) {
  const old = mixed.get(colours);
  if (old) return old;
  const dyes = colours.dyes.map(linear);
  const all = new Float32Array(dyes.flat());
  const [wool, leak] = [linear(colours.wool), linear(colours.leak)];
  const made = { dyes, all, wool, leak };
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
      const { table, view, ink, colours, paper, tone, pins, faced, leaks, clock } = scene;
      const { eye } = view;
      const { dyes, all, wool: raw, leak: red } = paintsOf(colours);
      print(ink);
      const things: Thing[] = [];
      const balls = table.balls();
      const front = table.open()?.ball;
      const pixels = (at: V3) => YARN * eye.see(at)[2] * density;
      const fine = (size: number): 0 | 1 | 2 => (size > 7 ? 0 : size > 2.6 ? 1 : 2);
      const dyeOf = (dye: number) => (dye < 0 ? raw : (dyes[dye % dyes.length] as Rgb));

      for (const ball of balls) {
        if (!ball.self && !ball.cord) continue;
        const { winding, r, axes } = ball;
        const gone = goneAt(winding, r);
        const [from, count] = shown(winding, r, gone);
        const middle: V3 = [ball.x, ball.y, r + ball.up * 1.1];
        const size = pixels(middle);
        const leaking = ball.leak === 'confirmed' ? 1 : ball.leak && leaks ? 0.5 : 0;
        things.push({
          kind: wool(winding),
          from,
          count,
          size: ball === front || ball.self ? fine(size) : fine(size * 0.6),
          hair: size > 2,
          values: {
            uC: middle,
            uX: axes[0],
            uY: axes[1],
            uZ: axes[2],
            uDye: dyeOf(ball.dye),
            uDyes: ball.plain ? all.map((v, n) => mix(v, raw[n % 3] as number, ball.plain)) : all,
            uRed: red,
            uMost: winding.most,
            uThreads: winding.threads,
            uYarn: YARN,
            uStep: STEP,
            uGone: gone,
            uShow: count,
            uLeak: leaking,
            uPlain: ball.plain,
            uDim: ball.dim,
            uPly: 0,
          },
        });
      }
      const strands = strandsOf(table, scene.tail).slice(0, ROWS);
      for (const [row, { points, dye, leak, dim, at }] of strands.entries()) {
        threads.lay(row, points);
        const size = pixels(at);
        things.push({
          kind: threads.kind,
          count: PIECES,
          size: fine(size),
          hair: size > 2,
          textures: [['uPath', threads.texture]],
          values: {
            uRow: row,
            uYarn: YARN * 0.95,
            uDye: leak === 'confirmed' ? red : dyeOf(dye),
            uRed: red,
            uPly: leak === 'possible' && leaks ? 1 : 0,
            uPulse: leak === 'confirmed' && clock !== null ? (clock * 46) % 64 : -1,
            uDim: dim,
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
