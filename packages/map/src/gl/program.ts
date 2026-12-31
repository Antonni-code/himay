export type Value = number | readonly number[] | Float32Array;
export type Values = Record<string, Value>;

/** The few WebGL2 calls that a program needs. What a shader does not use is left out by itself. */
export function program(gl: WebGL2RenderingContext, vertex: string, fragment: string, define = '') {
  const made = gl.createProgram();
  for (const [kind, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(kind) as WebGLShader;
    gl.shaderSource(
      shader,
      `#version 300 es\n${define}precision highp float;\nprecision highp int;\n${source}`,
    );
    gl.compileShader(shader);
    gl.attachShader(made, shader);
  }
  gl.bindAttribLocation(made, 0, 'aPatch');
  gl.linkProgram(made);
  if (!gl.getProgramParameter(made, gl.LINK_STATUS)) {
    const why = gl.getAttachedShaders(made)?.map((one) => gl.getShaderInfoLog(one));
    throw new Error(`${gl.getProgramInfoLog(made)} ${why}`);
  }
  const places = new Map<string, WebGLUniformLocation | null>();
  const at = (name: string) => {
    if (!places.has(name)) places.set(name, gl.getUniformLocation(made, name));
    return places.get(name) ?? null;
  };
  return {
    use: () => gl.useProgram(made),
    whole: (name: string, value: number) => gl.uniform1i(at(name), value),
    /** A list with four numbers for each entry. */
    fours: (name: string, list: Float32Array) => gl.uniform4fv(at(name), list),
    /** Numbers, points, colours, the matrix of a camera, and longer lists with four numbers for each entry. */
    set(values: Values) {
      for (const [name, value] of Object.entries(values)) {
        const place = at(name);
        if (!place) continue;
        if (typeof value === 'number') gl.uniform1f(place, value);
        else if (value.length === 16) gl.uniformMatrix4fv(place, false, value);
        else if (value.length === 2) gl.uniform2fv(place, value);
        else if (value.length === 4 || value.length > 16) gl.uniform4fv(place, value);
        else gl.uniform3fv(place, value);
      }
    },
  };
}
export type Program = ReturnType<typeof program>;
