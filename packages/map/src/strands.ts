import { chance } from './types.ts';

/** Points per strand. */
export const K = 18;

type Point = readonly [number, number];
type Core = { x: number; y: number; r: number };

/** Every strand is a row of points on springs. One flat array per number, so a frame touches little memory. */
export function createStrands() {
  let size = 0;
  let px = new Float32Array(0);
  let py = new Float32Array(0);
  let vx = new Float32Array(0);
  let vy = new Float32Array(0);
  let tx = new Float32Array(0);
  let ty = new Float32Array(0);

  const grow = (count: number) => {
    const wider = (old: Float32Array<ArrayBuffer>) => {
      const next = new Float32Array(count * K);
      next.set(old);
      return next;
    };
    [px, py, vx, vy, tx, ty] = [wider(px), wider(py), wider(vx), wider(vy), wider(tx), wider(ty)];
  };

  return {
    add(): number {
      if ((size + 1) * K > px.length) grow(Math.max(160, size * 2));
      return size++;
    },
    /** A ring around the ball, seen at an angle, that passes through the given point of it. */
    loop(slot: number, name: string, core: Core, scale: number, at?: { x: number; y: number }) {
      const radius = core.r * scale;
      const turn = chance(name, 2) * Math.PI * 2;
      const far = Math.sqrt(chance(name, 3)) * 0.97;
      const ux = at ? (at.x - core.x) / core.r : Math.cos(turn) * far;
      const uy = at ? (at.y - core.y) / core.r : Math.sin(turn) * far;
      const uz = Math.sqrt(Math.max(0, 1 - ux * ux - uy * uy));
      const lean = chance(name, 4) * Math.PI * 2;
      const [ax, ay, az] = [Math.cos(lean), Math.sin(lean), chance(name, 5) - 0.5];
      let qx = uy * az - uz * ay;
      let qy = uz * ax - ux * az;
      const long = Math.hypot(qx, qy, ux * ay - uy * ax) || 1;
      qx /= long;
      qy /= long;
      for (let k = 0; k < K; k++) {
        const t = (k / (K - 1)) * Math.PI * 2;
        const j = slot * K + K - 1 - k;
        tx[j] = core.x + (ux * Math.cos(t) + qx * Math.sin(t)) * radius;
        ty[j] = core.y + (uy * Math.cos(t) + qy * Math.sin(t)) * radius;
      }
    },
    /** A curve from one point to another, bent through a third. */
    thread(slot: number, [sx, sy]: Point, [bx, by]: Point, [ex, ey]: Point) {
      const wx = bx + (ex - bx) * 0.35;
      const wy = by + (ey - by) * 0.35;
      for (let k = 0; k < K; k++) {
        const t = k / (K - 1);
        const q = 1 - t;
        const [a, b, c, d] = [q * q * q, 3 * q * q * t, 3 * q * t * t, t * t * t];
        tx[slot * K + k] = a * sx + b * bx + c * wx + d * ex;
        ty[slot * K + k] = a * sy + b * by + c * wy + d * ey;
      }
    },
    /** Puts a strand, or all of them, where it is heading. */
    settle(slot?: number) {
      const [from, to] = slot === undefined ? [0, size * K] : [slot * K, (slot + 1) * K];
      for (let j = from; j < to; j++) {
        px[j] = tx[j] as number;
        py[j] = ty[j] as number;
        vx[j] = 0;
        vy[j] = 0;
      }
    },
    /** Moves everything by one frame. Returns false once nothing moves any more. */
    step(seconds: number): boolean {
      const h = seconds / 2;
      let most = 0;
      for (let pass = 0; pass < 2; pass++) {
        for (let j = 0; j < size * K; j++) {
          const pull = 70 + (90 * (j % K)) / (K - 1);
          const drag = 1.55 * Math.sqrt(pull);
          const dx = (tx[j] as number) - (px[j] as number);
          const dy = (ty[j] as number) - (py[j] as number);
          const nextX = (vx[j] as number) + (pull * dx - drag * (vx[j] as number)) * h;
          const nextY = (vy[j] as number) + (pull * dy - drag * (vy[j] as number)) * h;
          vx[j] = nextX;
          vy[j] = nextY;
          px[j] = (px[j] as number) + nextX * h;
          py[j] = (py[j] as number) + nextY * h;
          const moving = Math.abs(nextX) + Math.abs(nextY) + Math.abs(dx) + Math.abs(dy);
          if (moving > most) most = moving;
        }
      }
      return most > 0.4;
    },
    trace(path: CanvasRenderingContext2D, slot: number) {
      const o = slot * K;
      path.moveTo(px[o] as number, py[o] as number);
      for (let j = o + 1; j < o + K - 1; j++) {
        const [x, y, nx, ny] = [px[j], py[j], px[j + 1], py[j + 1]] as [number, number, number, number];
        path.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
      }
      path.lineTo(px[o + K - 1] as number, py[o + K - 1] as number);
    },
    /** The free end, where the mark sits. */
    end: (slot: number): [number, number] => [px[slot * K + K - 1] as number, py[slot * K + K - 1] as number],
    /** A point part of the way along, from 0 to 1. */
    along(slot: number, share: number): [number, number] {
      const at = Math.min(K - 1.001, Math.max(0, share * (K - 1)));
      const j = slot * K + Math.floor(at);
      const q = at % 1;
      const mix = (list: Float32Array) => (list[j] as number) * (1 - q) + (list[j + 1] as number) * q;
      return [mix(px), mix(py)];
    },
  };
}

export type Strands = ReturnType<typeof createStrands>;
