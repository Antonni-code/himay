import type { Point } from './strands.ts';

/** How far away the eye is, in pixels. Things in the plane of the page keep their size and place. */
export const EYE = 1500;

const spring = (value: number, speed: number, goal: number, pull: number, drag: number, h: number) => {
  const next = speed + (pull * (goal - value) - drag * speed) * h;
  return [value + next * h, next] as const;
};

/** Turns the thread in space around the middle of the ball. Straight on, it changes nothing. */
export function createCamera() {
  let [cx, cy] = [0, 0];
  let [yaw, pitch, yawSpeed, pitchSpeed] = [0, 0, 0, 0];
  /** What the hand has turned, and the little that follows the pointer. */
  let [turned, tipped, leanX, leanY] = [0, 0, 0, 0];
  let held = false;
  let [flingX, flingY] = [0, 0];

  return {
    centre(x: number, y: number) {
      [cx, cy] = [x, y];
    },
    angles: () => [yaw, pitch] as const,
    middle: () => [cx, cy] as const,
    lean(x: number, y: number) {
      [leanX, leanY] = [x, y];
    },
    drag(dx: number, dy: number, passed: number) {
      held = true;
      turned += dx * 0.006;
      tipped = Math.max(-1.2, Math.min(1.2, tipped - dy * 0.006));
      const quick = 0.006 / Math.max(0.008, passed);
      [flingX, flingY] = [dx * quick, -dy * quick];
    },
    release() {
      held = false;
    },
    /** Back to the front, the short way round. */
    front() {
      const whole = Math.round(yaw / (Math.PI * 2)) * Math.PI * 2;
      [turned, tipped, flingX, flingY] = [whole, 0, 0, 0];
    },
    settle() {
      [yaw, pitch, yawSpeed, pitchSpeed, flingX, flingY] = [turned, tipped, 0, 0, 0, 0];
    },
    /** Returns false once it is at rest. */
    step(h: number): boolean {
      if (!held) {
        const slow = Math.exp(-h * 2.6);
        turned += flingX * h;
        tipped = Math.max(-1.2, Math.min(1.2, tipped + flingY * h));
        [flingX, flingY] = [flingX * slow, flingY * slow];
      }
      [yaw, yawSpeed] = spring(yaw, yawSpeed, turned + leanX, 90, 17, h);
      [pitch, pitchSpeed] = spring(pitch, pitchSpeed, tipped + leanY, 90, 17, h);
      const off = Math.abs(turned + leanX - yaw) + Math.abs(tipped + leanY - pitch);
      const speed = Math.abs(yawSpeed) + Math.abs(pitchSpeed) + Math.abs(flingX) + Math.abs(flingY);
      return off + speed > 0.002;
    },
    /** Where a point in space is on the screen, and how much nearer things look there. */
    see([x, y, z]: Point): [x: number, y: number, scale: number] {
      const [dx, dy] = [x - cx, y - cy];
      const [cosY, sinY, cosP, sinP] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
      const x1 = dx * cosY + z * sinY;
      const z1 = z * cosY - dx * sinY;
      const near = EYE / (EYE - (dy * sinP + z1 * cosP));
      return [cx + x1 * near, cy + (dy * cosP - z1 * sinP) * near, near];
    },
    /** The point of the ball under a point of the screen, for a finger that touches it. */
    touch(sx: number, sy: number, radius: number): Point | null {
      const [a, b] = [sx - cx, sy - cy];
      const left = radius * radius - a * a - b * b;
      if (left < 0) return null;
      const c = Math.sqrt(left);
      const [cosY, sinY, cosP, sinP] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
      const z1 = c * cosP - b * sinP;
      return [cx + a * cosY - z1 * sinY, cy + b * cosP + c * sinP, a * sinY + z1 * cosY];
    },
  };
}

export type Camera = ReturnType<typeof createCamera>;
