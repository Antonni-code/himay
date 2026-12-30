import { clamp, rnd, TAU } from '../vec.ts';

const [WIDE, HIGH, MANY] = [1024, 256, 2300];

/**
 * A picture of spun wool that goes on in every direction: how high each fibre lies, which way it leans and how light it is.
 */
export function fibres(): Uint8Array {
  const high = new Float32Array(WIDE * HIGH);
  const tone = new Float32Array(WIDE * HIGH).fill(0.4);
  const at = (x: number, y: number) => (((y % HIGH) + HIGH) % HIGH) * WIDE + (x % WIDE);
  for (let n = 0; n < MANY; n++) {
    const [y0, x0, long] = [rnd(n) * HIGH, rnd(n + 0.31) * WIDE, 140 + rnd(n + 0.62) * 420];
    const [slope, lift, light] = [(rnd(n + 0.13) - 0.5) * 0.09, 0.25 + 0.75 * rnd(n + 0.77), rnd(n + 0.51)];
    const [wave, big] = [rnd(n + 0.9) * TAU, 1 + rnd(n + 0.2) * 2.4];
    for (let x = 0; x < long; x++) {
      const y = y0 + x * slope + Math.sin(x * 0.021 + wave) * big;
      const end = Math.min(1, x / 30, (long - x) / 30);
      for (let d = -2; d <= 2; d++) {
        const row = Math.floor(y) + d;
        const now = lift * end * Math.exp(-((row + 0.5 - y) ** 2) * 0.9);
        const i = at(Math.floor(x0 + x), row);
        if (now <= (high[i] as number)) continue;
        high[i] = now;
        tone[i] = light;
      }
    }
  }
  const data = new Uint8Array(WIDE * HIGH * 4);
  for (let y = 0; y < HIGH; y++)
    for (let x = 0; x < WIDE; x++) {
      const i = at(x, y);
      const lean = (high[at(x, y - 1)] as number) - (high[at(x, y + 1)] as number);
      data[i * 4] = (high[i] as number) * 255;
      data[i * 4 + 1] = clamp(0.5 + lean * 0.55) * 255;
      data[i * 4 + 2] = (tone[i] as number) * 255;
      data[i * 4 + 3] = 255;
    }
  return data;
}

export function fibreTexture(gl: WebGL2RenderingContext): WebGLTexture {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, WIDE, HIGH, 0, gl.RGBA, gl.UNSIGNED_BYTE, fibres());
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  const fine = gl.getExtension('EXT_texture_filter_anisotropic');
  if (fine) gl.texParameterf(gl.TEXTURE_2D, fine.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  return texture;
}
