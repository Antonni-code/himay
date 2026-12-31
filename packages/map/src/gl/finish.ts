import type { Glass } from '../glass.ts';
import { GLASS_FRAGMENT } from './glass.ts';
import type { Mesh } from './mesh.ts';
import { type Program, program, type Values } from './program.ts';
import type { Picture, Textures } from './scene.ts';
import type { Sheets } from './sheets.ts';
import * as table from './table.ts';

type Draw = (run: Program, mesh: Mesh, all: Values, textures: Textures) => void;

/** What happens to the picture of the table before anybody sees it: glow, lens and film, and the glass in front of it. */
export function createFinish(gl: WebGL2RenderingContext, sheets: Sheets, square: Mesh, draw: Draw) {
  const glow = program(gl, table.WHOLE_VERTEX, table.GLOW_FRAGMENT);
  const lens = program(gl, table.WHOLE_VERTEX, table.LENS_FRAGMENT, '#define TAPS 40\n');
  const pane = program(gl, table.WHOLE_VERTEX, GLASS_FRAGMENT);

  /** The glass over the last picture. When only the glass moves, this is all there is to draw. */
  const glaze = (glass: Glass, tone: number, density: number) => {
    const { w, h, over } = sheets.now();
    if (!over) return;
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    pane.use();
    pane.whole('uMany', glass.count);
    for (const [name, list] of [
      ['uPane', glass.shape],
      ['uKind', glass.kind],
      ['uWave', glass.waves],
    ] as const)
      pane.fours(name, list);
    const all = {
      uRoom: [w / density, h / density],
      uHand: glass.hand,
      uTone: tone,
      uSolid: glass.solid,
      uFine: Math.log2(density),
    };
    draw(pane, square, all, [['uTex', over.picture]]);
  };

  return {
    glaze,
    /** `glass` is null where the browser itself draws the glass: then the picture goes straight to the screen. */
    paint({ blur, corner, gain }: Picture, glass: Glass | null, tone: number, density: number) {
      const clear = !glass?.count;
      const { w, h, picture, read, glow: shine, soft } = sheets.now();
      gl.disable(gl.DEPTH_TEST);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, sheets.smooth);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, read);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, soft);
      gl.viewport(0, 0, Math.max(1, w >> 3), Math.max(1, h >> 3));
      draw(glow, square, { uStep: [3 / w, 3 / h], uCut: 1.15 }, [['uTex', picture]]);
      const over = clear ? null : sheets.over();
      gl.bindFramebuffer(gl.FRAMEBUFFER, over?.frame ?? null);
      gl.viewport(0, 0, w, h);
      const last = { uStep: [1 / w, 1 / h], uBlur: blur, uCorner: corner, uGain: gain };
      draw(lens, square, last, [
        ['uTex', picture],
        ['uGlow', shine],
      ]);
      if (!over || !glass) return;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, over.picture);
      gl.generateMipmap(gl.TEXTURE_2D);
      glaze(glass, tone, density);
    },
  };
}
