/** Pixels a second, and how wide the light is. */
const [QUICK, WIDE] = [950, 60];

/** One light that runs out from the ball over yarn, cords and drops, and says that now everything is there. */
export function createWave() {
  /** How far it has come. Null while there is none. */
  let far: number | null = null;
  let told = true;
  /** How far there is anything to see. */
  let edge = 1500;
  return {
    /** The ball is at `x`, `y` in a window of this size. */
    within(x: number, y: number, w: number, h: number) {
      edge = Math.hypot(Math.max(x, w - x), Math.max(y, h - y)) + WIDE * 2;
    },
    far: () => far ?? -1e4,
    /** How strongly it falls on something so many pixels from the ball. */
    on: (away: number): number => (far === null ? 0 : Math.exp(-(((away - far) / WIDE) ** 2))),
    /** `out` is how much of the yarn is out, and `moves` whether more of it is on its way. True while the light runs. */
    step(out: number, moves: boolean, seconds: number | null): boolean {
      if (seconds === null) {
        [far, told] = [null, out > 0.9 && !moves];
        return false;
      }
      if (far !== null) far = far > edge ? null : far + QUICK * seconds;
      if (out < 0.9 || moves) told = told && out >= 0.9;
      else if (!told) [far, told] = [0, true];
      return far !== null;
    },
  };
}
