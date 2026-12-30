import { EYE } from '../camera.ts';
import { spin } from '../fibres.ts';
import { K } from '../strands.ts';
import { BALL, BALL_INK } from './ball.ts';
import { BEAD, BEAD_INK, BEADS } from './drops.ts';
import type { Frame } from './frame.ts';
import { FULL, GLASS_INK, PANES, TABLE_INK } from './glass.ts';
import { picture, program, rows, sheet } from './program.ts';
import { PIECES, SHADOW_INK, STRAND, YARN, YARN_INK } from './yarn.ts';

/** The texture unit that keeps the fibres. */
const FIBRES = 2;

/** Draws thread, beads and glass on the graphics card. Null where a browser has none for us. `slow` takes any. */
export function createPainter(canvas: HTMLCanvasElement, slow = false) {
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    powerPreference: 'high-performance',
    // Without a graphics card the flat drawing looks better than this one at two pictures a second.
    failIfMajorPerformanceCaveat: !slow,
  }) as WebGL2RenderingContext | null;
  if (!gl) return null;
  const yarn = program(gl, YARN, YARN_INK);
  const cast = program(gl, YARN, SHADOW_INK);
  const wound = program(gl, BALL, BALL_INK);
  const bead = program(gl, BEADS, BEAD_INK);
  const table = program(gl, FULL, TABLE_INK);
  const glass = program(gl, FULL, GLASS_INK);
  const threads = rows(gl, STRAND);
  const marks = rows(gl, BEAD);
  const empty = gl.createVertexArray();
  const scene = sheet(gl, true);
  const shadow = sheet(gl, false);
  const points = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, points);
  for (const name of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
    gl.texParameteri(gl.TEXTURE_2D, name, gl.NEAREST);
  picture(gl, FIBRES, spin());
  let [w, h, ratio] = [1, 1, 1];

  const cover = () => {
    gl.bindVertexArray(empty);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindVertexArray(null);
  };

  return {
    /** Waits until everything asked for so far is really drawn. */
    done() {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    },
    /** Gives back all the memory. Nothing can be drawn after this. */
    free: () => gl.getExtension('WEBGL_lose_context')?.loseContext(),
    size(width: number, height: number, density: number) {
      [w, h, ratio] = [width, height, density];
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
      scene.size(canvas.width, canvas.height);
      shadow.size(Math.ceil(w / 3), Math.ceil(h / 3));
    },
    paint({
      strands,
      camera,
      core,
      ground,
      ball,
      wool,
      rope,
      thick,
      clock,
      tones,
      panes,
      pointer,
      solid,
      ...what
    }: Frame) {
      const [yaw, pitch] = camera.angles();
      const dusk = tones.dark ? 1 : 0;
      const [sx, sy, near] = camera.see(core);
      const stand = (one: ReturnType<typeof program>) => {
        one.use();
        one.set('room', w, h);
        one.set('mid', ...camera.middle());
        one.set('turn', Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch));
        one.set('ball', ball);
        one.set('core', ...core);
        // How near something is and how large it looks say the same.
        one.set('seat', sx, sy, EYE - EYE / near, near);
        one.set('ground', ground);
        one.set('paper', ...tones.paper);
        one.set('dusk', dusk);
        one.set('clock', clock);
        one.set('wave', what.wave);
        one.set('rope', ...rope);
        one.set('girth', thick);
        one.whole('points', 0);
        one.whole('fibres', FIBRES);
      };
      const count = strands.count();
      gl.bindTexture(gl.TEXTURE_2D, points);
      const data = strands.points().subarray(0, count * K * 4);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, K, count, 0, gl.RGBA, gl.FLOAT, data);
      threads.fill(what.threads.data, what.threads.count);
      marks.fill(what.beads.data, what.beads.count);

      shadow.begin();
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendEquation(gl.MAX);
      stand(cast);
      cast.set('thrown', 1);
      threads.draw((PIECES + 1) * 2, what.threads.count);
      gl.disable(gl.BLEND);
      shadow.end();

      scene.begin();
      gl.clear(gl.DEPTH_BUFFER_BIT);
      stand(table);
      shadow.bind(1);
      table.whole('shadow', 1);
      cover();
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      const list = new Float32Array(tones.yarns.flatMap((tone) => [...tone, 1]));
      for (const loose of [0, 1]) {
        if (loose) {
          // What is as fine as down is mixed with what lies behind it, and hides nothing.
          gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
          gl.enable(gl.BLEND);
          gl.blendEquation(gl.FUNC_ADD);
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
          gl.depthMask(false);
        }
        stand(wound);
        wound.set('loose', loose);
        wound.list('band', wool.bands);
        wound.set('front', ...wool.front);
        wound.set('wide', wool.wide);
        wound.set('rolled', wool.rolled);
        wound.list('yarns', list);
        wound.set('touch', ...what.touch);
        cover();
        gl.bindTexture(gl.TEXTURE_2D, points);
        stand(yarn);
        yarn.set('loose', loose);
        yarn.set('thrown', 0);
        yarn.set('leak', ...tones.leak);
        threads.draw((PIECES + 1) * 2, what.threads.count);
      }
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      if (what.beads.count) {
        // The drops look through at the thread, so that has to be readable first.
        scene.end(false);
        scene.begin();
        stand(bead);
        scene.bind(1);
        bead.whole('behind', 1);
        marks.draw(4, what.beads.count);
      }
      gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      gl.disable(gl.DEPTH_TEST);
      scene.end();

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      stand(glass);
      scene.bind(0);
      glass.whole('scene', 0);
      glass.set('pane', ...tones.pane);
      glass.set('accent', ...tones.accent);
      glass.set('pointer', ...pointer);
      glass.set('solid', solid);
      glass.whole('many', Math.min(PANES, panes.count));
      glass.list('shape', panes.shape);
      glass.list('stuff', panes.stuff);
      cover();
    },
  };
}

export type Painter = NonNullable<ReturnType<typeof createPainter>>;
