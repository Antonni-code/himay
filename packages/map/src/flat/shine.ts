import type { Rgb } from '../gl/painter.ts';
import { paper } from './paper.ts';

/** Towards the lamp, at the upper left. */
const [SX, SY] = [-0.5924, -0.8056];
/** How much room the shade and the light around a drop need, in radii. */
export const ROOM = 1.9;

const soft = (from: number, to: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

export type Shine = {
  /** Radius in pixels. */
  r: number;
  dark: boolean;
  /** What the light in it looks like: warm white, or its own colour. */
  tint: Rgb | null;
  kind: 'full' | 'loading' | 'group';
};

/** Fills a picture with shade (`k`) and light (`light`, in a colour) that lie over what is already there. */
function fill(
  side: number,
  r: number,
  each: (x: number, y: number, far: number) => [k: number, light: number, colour: Rgb],
) {
  const [canvas, g] = paper(side, side);
  const image = new ImageData(side, side);
  for (let row = 0, o = 0; row < side; row++)
    for (let column = 0; column < side; column++, o += 4) {
      const [x, y] = [(column + 0.5 - side / 2) / r, (row + 0.5 - side / 2) / r];
      const [k, light, colour] = each(x, y, Math.hypot(x, y));
      const much = 1 - (1 - k) * (1 - Math.min(1, light));
      if (much < 0.004) continue;
      for (let n = 0; n < 3; n++)
        image.data[o + n] = ((colour[n] as number) * Math.min(1, light) * 255) / much;
      image.data[o + 3] = much * 255;
    }
  g.putImageData(image, 0, 0);
  return canvas;
}

/** On the table under a drop: its shade, and in that the light it has gathered. It follows `gl/drops.ts`. */
export function under({ r, dark, tint, kind }: Shine): HTMLCanvasElement {
  const film = kind === 'loading';
  return fill(Math.ceil(r * ROOM * 2), r, (x, y) => {
    const near = Math.max(0, Math.hypot(x + SX * 0.42, y + SY * 0.42) - 0.55);
    const shade = Math.exp(-near * near * 5) * (dark ? 0.5 : 0.42) * (film ? 0.35 : 1);
    const [cx, cy] = [x + SX * 1.02, y + SY * 1.02];
    const [a, b] = [(cx * SX + cy * SY) * 1.5, cy * SX - cx * SY];
    const light = Math.exp(-(a * a + b * b) * 7) * (film ? 0.25 : 1) * (dark ? 0.3 : 0.26);
    return [shade, light, tint ?? [1, 0.93, 0.8]];
  });
}

/** In a drop: dark where the light comes in, bright where it leaves, and the window it hangs in front of. */
export function over({ r, dark, tint, kind }: Shine): HTMLCanvasElement {
  const film = kind === 'loading';
  return fill(Math.ceil(r * 2) + 4, r, (x, y, far) => {
    const cover = Math.max(0, Math.min(1, (1 - far) * r + 0.5));
    if (!cover) return [0, 0, [1, 1, 1]];
    const facing = x * SX + y * SY;
    let k = 0.4 * soft(-0.35, 0.95, facing) * soft(0.2, 1, far);
    k = 1 - (1 - k) * (1 - (dark ? 0.42 : 0.5) * soft(0.82, 1, far));
    const glow = soft(0.15, 0.92, -facing) * soft(0.3, 0.82, far) * (1 - soft(0.9, 1, far) * 0.6);
    const [wx, wy] = [x - SX * 0.56, y - SY * 0.56];
    const [a, b] = [wx * SX + wy * SY, (wy * SX - wx * SY) * 0.62];
    const window = 1 - soft(0.1, 0.2, Math.max(Math.abs(a + b * b * 1.6), Math.abs(b)));
    const bars = r > 18 ? 1 - 0.5 * (1 - soft(0, 0.022, Math.abs(b))) : 1;
    const spark = Math.exp(-((x + SX * 0.74) ** 2 + (y + SY * 0.74) ** 2) * 60);
    const rim = soft(0.8, 0.95, far) * (1 - soft(0.95, 1, far)) * soft(-0.2, 0.9, facing);
    let light = (window * bars * 0.92 + spark * 0.5) * (film ? 0.4 : 1) + rim * 0.34;
    const own = glow * (dark ? 0.55 : 0.34) + (dark ? 0.03 : 0);
    // Still loading: a skin with nothing in it.
    const skin = film ? soft(1 - Math.max(0.2, 2.4 / r), 1, far) * 0.85 : 1;
    // Several small ones together: a groove.
    if (kind === 'group') k = Math.max(k, 0.55 * (1 - soft(0.05, 0.12, Math.abs(far - 0.7))));
    const colour: Rgb = tint && own > light ? tint : [1, 0.96, 0.89];
    light = 1 - (1 - Math.min(1, light)) * (1 - own);
    return [k * skin * cover, light * Math.max(skin, film ? 0.35 : 0) * cover, colour];
  });
}
