/** Side of the picture that holds what the lamp sees. */
export const SHADOW = 2048;

const made = (gl: WebGL2RenderingContext, w: number, h: number, format: [number, number, number]) => {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, format[0], w, h, 0, format[1], format[2], null);
  for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
    gl.texParameteri(gl.TEXTURE_2D, key, gl.LINEAR);
  for (const key of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D, key, gl.CLAMP_TO_EDGE);
  return texture;
};
const into = (gl: WebGL2RenderingContext, texture: WebGLTexture, place: number) => {
  const frame = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, place, gl.TEXTURE_2D, texture, 0);
  return frame;
};

/** Everything that is drawn into before the screen: what the lamp sees, the picture with smooth edges, and its glow. */
export function createSheets(gl: WebGL2RenderingContext) {
  const shadow = made(gl, SHADOW, SHADOW, [gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT]);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  const lamp = into(gl, shadow, gl.DEPTH_ATTACHMENT);
  gl.drawBuffers([gl.NONE]);
  // Bright spots are brighter than a screen. A card that cannot keep them loses only the glow.
  const bright = gl.getExtension('EXT_color_buffer_float') ?? gl.getExtension('EXT_color_buffer_half_float');
  const format: [number, number, number] = bright
    ? [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT]
    : [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE];
  const smooth = gl.createFramebuffer();
  let [w, h] = [0, 0];
  let buffers: WebGLRenderbuffer[] = [];
  let sheets: { picture: WebGLTexture; read: WebGLFramebuffer; glow: WebGLTexture; soft: WebGLFramebuffer };
  /** The finished picture, for the glass to look through. Only there once there is glass. */
  let over: { picture: WebGLTexture; frame: WebGLFramebuffer } | null = null;
  const forget = () => {
    if (!over) return;
    gl.deleteTexture(over.picture);
    gl.deleteFramebuffer(over.frame);
    over = null;
  };

  return {
    shadow,
    lamp,
    smooth,
    now: () => ({ ...sheets, w, h, over }),
    over() {
      if (over) return over;
      const picture = made(gl, w, h, [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE]);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      over = { picture, frame: into(gl, picture, gl.COLOR_ATTACHMENT0) };
      return over;
    },
    size(width: number, height: number) {
      if (w === width && h === height) return;
      [w, h] = [width, height];
      forget();
      for (const old of buffers) gl.deleteRenderbuffer(old);
      if (sheets) {
        gl.deleteTexture(sheets.picture);
        gl.deleteTexture(sheets.glow);
        gl.deleteFramebuffer(sheets.read);
        gl.deleteFramebuffer(sheets.soft);
      }
      const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) as number);
      gl.bindFramebuffer(gl.FRAMEBUFFER, smooth);
      buffers = [
        [format[0], gl.COLOR_ATTACHMENT0] as const,
        [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT] as const,
      ].map(([inner, place]) => {
        const buffer = gl.createRenderbuffer();
        gl.bindRenderbuffer(gl.RENDERBUFFER, buffer);
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, inner, w, h);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, place, gl.RENDERBUFFER, buffer);
        return buffer;
      });
      const picture = made(gl, w, h, format);
      const read = into(gl, picture, gl.COLOR_ATTACHMENT0);
      const glow = made(gl, Math.max(1, w >> 3), Math.max(1, h >> 3), format);
      sheets = { picture, read, glow, soft: into(gl, glow, gl.COLOR_ATTACHMENT0) };
    },
  };
}
export type Sheets = ReturnType<typeof createSheets>;
