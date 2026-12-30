import type { Fibres } from '../fibres.ts';

/** The few WebGL2 calls everything here is made of. */
export function program(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const made = gl.createProgram();
  for (const [kind, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(kind) as WebGLShader;
    gl.shaderSource(shader, `#version 300 es\nprecision highp float;\nprecision highp int;\n${source}`);
    gl.compileShader(shader);
    gl.attachShader(made, shader);
  }
  gl.linkProgram(made);
  if (!gl.getProgramParameter(made, gl.LINK_STATUS)) {
    const why = gl.getAttachedShaders(made)?.map((one) => gl.getShaderInfoLog(one));
    throw new Error(`${gl.getProgramInfoLog(made)} ${why}`);
  }
  const places = new Map<string, WebGLUniformLocation | null>();
  const at = (name: string) => {
    if (!places.has(name)) places.set(name, gl.getUniformLocation(made, name));
    return places.get(name) as WebGLUniformLocation | null;
  };
  return {
    use: () => gl.useProgram(made),
    whole: (name: string, value: number) => gl.uniform1i(at(name), value),
    /** One to four numbers. */
    set(name: string, ...v: number[]) {
      if (v.length === 1) gl.uniform1f(at(name), v[0] as number);
      else if (v.length === 2) gl.uniform2fv(at(name), v);
      else if (v.length === 3) gl.uniform3fv(at(name), v);
      else gl.uniform4fv(at(name), v);
    },
    list: (name: string, values: Float32Array) => gl.uniform4fv(at(name), values),
  };
}
export type Program = ReturnType<typeof program>;

/** Data for one copy per row. `parts` says how many numbers each input of the shader takes. */
export function rows(gl: WebGL2RenderingContext, parts: number[]) {
  const array = gl.createVertexArray();
  const buffer = gl.createBuffer();
  const wide = parts.reduce((sum, part) => sum + part, 0);
  gl.bindVertexArray(array);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  let offset = 0;
  for (const [place, part] of parts.entries()) {
    gl.enableVertexAttribArray(place);
    gl.vertexAttribPointer(place, part, gl.FLOAT, false, wide * 4, offset * 4);
    gl.vertexAttribDivisor(place, 1);
    offset += part;
  }
  gl.bindVertexArray(null);
  return {
    fill(data: Float32Array, count: number) {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, count * wide), gl.DYNAMIC_DRAW);
    },
    draw(corners: number, count: number) {
      gl.bindVertexArray(array);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, corners, count);
      gl.bindVertexArray(null);
    },
  };
}

/** Keeps a picture that goes round from left to right, also in smaller sizes. */
export function picture(gl: WebGL2RenderingContext, unit: number, { data, wide, high }: Fibres) {
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA8,
    wide,
    high,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    new Uint8Array(data.buffer),
  );
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.activeTexture(gl.TEXTURE0);
}

/** A picture to draw into and read from. With `depth` its edges are smoothed four times over. */
export function sheet(gl: WebGL2RenderingContext, depth: boolean) {
  const texture = gl.createTexture();
  const read = gl.createFramebuffer();
  const write = depth ? gl.createFramebuffer() : read;
  const [colour, far] = depth ? [gl.createRenderbuffer(), gl.createRenderbuffer()] : [];
  let [w, h] = [0, 0];
  return {
    size(width: number, height: number) {
      if (w === width && h === height) return;
      [w, h] = [width, height];
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
      gl.bindFramebuffer(gl.FRAMEBUFFER, read);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      if (!colour || !far) return;
      gl.bindFramebuffer(gl.FRAMEBUFFER, write);
      const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) as number);
      for (const [buffer, format, place] of [
        [colour, gl.RGBA8, gl.COLOR_ATTACHMENT0],
        [far, gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT],
      ] as const) {
        gl.bindRenderbuffer(gl.RENDERBUFFER, buffer);
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, w, h);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, place, gl.RENDERBUFFER, buffer);
      }
    },
    begin() {
      gl.bindFramebuffer(gl.FRAMEBUFFER, write);
      gl.viewport(0, 0, w, h);
    },
    /** Makes what was drawn readable, also in smaller and softer sizes. */
    end(soft = true) {
      if (depth) {
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, write);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, read);
        gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      }
      gl.bindTexture(gl.TEXTURE_2D, texture);
      if (soft) gl.generateMipmap(gl.TEXTURE_2D);
    },
    bind(unit: number) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.activeTexture(gl.TEXTURE0);
    },
  };
}
