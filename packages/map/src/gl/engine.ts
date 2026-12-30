import { fibreTexture } from './fibres.ts';
import { globe, hairs, type Mesh, patch } from './mesh.ts';
import { type Program, program, type Values } from './program.ts';
import { type Kind, lampOf, type Picture, type Textures, type Thing } from './scene.ts';
import { createSheets, SHADOW } from './sheets.ts';
import * as table from './table.ts';
import { NOTHING, YARN_FRAGMENT, yarnVertex } from './yarn.ts';

/** What calls itself a graphics card without being one. */
const STAND_IN = /swiftshader|llvmpipe|softpipe|basic render|software/i;

/**
 * Draws yarn, pins and the table they lie on. Null where the browser has no WebGL2, or only a slow stand-in for a
 * graphics card. `any` takes that one too.
 */
export function createEngine(canvas: HTMLCanvasElement, any = false) {
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    failIfMajorPerformanceCaveat: !any,
    powerPreference: 'high-performance',
  });
  if (!gl) return null;
  // Not every browser admits that it draws with the processor instead.
  const info = any ? null : gl.getExtension('WEBGL_debug_renderer_info');
  if (info && STAND_IN.test(String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)))) return null;
  const sheets = createSheets(gl);
  const fibre = fibreTexture(gl);
  gl.bindVertexArray(gl.createVertexArray());
  const square = patch(gl, 1, 1);
  const cloth = program(gl, table.TABLE_VERTEX, table.TABLE_FRAGMENT);
  const glow = program(gl, table.WHOLE_VERTEX, table.GLOW_FRAGMENT);
  const lens = program(gl, table.WHOLE_VERTEX, table.LENS_FRAGMENT, '#define TAPS 40\n');
  let [w, h] = [1, 1];

  /** Binds numbers that belong to one copy each. */
  const each = (buffer: WebGLBuffer, places: number, from: number) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    for (let n = 0; n < places; n++) {
      gl.enableVertexAttribArray(2 + n);
      gl.vertexAttribPointer(2 + n, 4, gl.FLOAT, false, places * 16, from * places * 16 + n * 16);
      gl.vertexAttribDivisor(2 + n, 1);
    }
  };
  const draw = (run: Program, mesh: Mesh, all: Values, textures: Textures, thing?: Thing) => {
    run.use();
    run.set(all);
    if (thing) run.set(thing.values);
    for (const [unit, [name, texture]] of textures.entries()) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      run.whole(name, unit);
    }
    for (let n = 1; n < 5; n++) gl.disableVertexAttribArray(n);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, mesh.part === 3 ? 3 : 2, gl.FLOAT, false, mesh.part * 4, 0);
    if (mesh.part === 6) {
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 24, 8);
    }
    thing?.kind.bind?.(thing.from ?? 0);
    if (thing) gl.drawArraysInstanced(gl.TRIANGLES, 0, mesh.count, thing.count);
    else gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
  };

  return {
    gl,
    each,
    /** A kind of yarn: `along` and `round` are the parts one copy of it is made of. */
    yarn(centre: string, along: number, round: number, hair: number, bind?: Kind['bind']): Kind {
      const vertex = yarnVertex(centre);
      return {
        lit: program(gl, vertex, YARN_FRAGMENT),
        dark: program(gl, vertex, NOTHING),
        down: program(gl, vertex, YARN_FRAGMENT, '#define HAIR\n'),
        hairs: hairs(gl, hair),
        meshes: [
          patch(gl, along, round),
          patch(gl, Math.ceil(along * 0.6), Math.max(5, round - 2)),
          patch(gl, Math.ceil(along * 0.4), 4),
        ],
        ...(bind && { bind }),
      };
    },
    /** Pins: their heads or their needles. */
    pin(head: boolean, bind: Kind['bind']): Kind {
      const define = head ? '#define HEAD\n' : '';
      const mesh = head ? globe(gl) : patch(gl, 1, 7);
      return {
        lit: program(gl, table.PIN_VERTEX, table.PIN_FRAGMENT, define),
        dark: program(gl, table.PIN_VERTEX, NOTHING, define),
        meshes: [mesh, mesh, mesh],
        ...(bind && { bind }),
      };
    },
    size(wide: number, high: number) {
      [w, h] = [Math.max(2, Math.round(wide)), Math.max(2, Math.round(high))];
      canvas.width = w;
      canvas.height = h;
      sheets.size(w, h);
    },
    paint({ eye, light, things, paper, ink, focus, blur, gain, corner }: Picture) {
      const lamp = lampOf(light);
      const all: Values = {
        uEye: eye.at,
        uSun: light.sun,
        uSunC: light.sunC,
        uSky: light.sky,
        uFloor: light.floor,
        uLight: lamp,
        uSoft: light.soft / light.wide,
        uFocus: focus,
        uAperture: 1.3,
        uPx: [2 / w, 2 / h],
      };
      const seen: Textures = [
        ['uShadow', sheets.shadow],
        ['uFib', fibre],
      ];
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, sheets.lamp);
      gl.viewport(0, 0, SHADOW, SHADOW);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1.5, 2);
      for (const each of things)
        draw(each.kind.dark, each.kind.meshes[2], { ...all, uVP: lamp }, each.textures ?? [], each);
      gl.disable(gl.POLYGON_OFFSET_FILL);

      const view = { ...all, uVP: eye.vp };
      gl.bindFramebuffer(gl.FRAMEBUFFER, sheets.smooth);
      gl.viewport(0, 0, w, h);
      gl.clearColor(...paper, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      for (const each of things)
        draw(each.kind.lit, each.kind.meshes[each.size], view, [...seen, ...(each.textures ?? [])], each);
      const far = eye.far * 4;
      const printed: Values = {
        uPaper: paper,
        uArea: [eye.at[0] - far, eye.at[1] - far, far * 2, far * 2],
        uInkOn: ink.on,
        uInkArea: ink.area,
        uInkC: ink.colour,
      };
      draw(cloth, square, { ...view, ...printed }, [...seen, ['uInk', ink.texture]]);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      gl.depthMask(false);
      for (const each of things)
        if (each.hair && each.kind.down && each.kind.hairs)
          draw(each.kind.down, each.kind.hairs, view, [...seen, ...(each.textures ?? [])], each);
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      gl.disable(gl.DEPTH_TEST);

      const { picture, read, glow: shine, soft } = sheets.now();
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, sheets.smooth);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, read);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, soft);
      gl.viewport(0, 0, Math.max(1, w >> 3), Math.max(1, h >> 3));
      draw(glow, square, { uStep: [3 / w, 3 / h], uCut: 1.15 }, [['uTex', picture]]);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, w, h);
      const last = { uStep: [1 / w, 1 / h], uBlur: blur, uCorner: corner, uGain: gain };
      draw(lens, square, last, [
        ['uTex', picture],
        ['uGlow', shine],
      ]);
    },
  };
}
export type Engine = NonNullable<ReturnType<typeof createEngine>>;
