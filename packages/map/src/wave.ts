/** Pixels a second, how wide the light is, and how far it goes. */
const [QUICK, WIDE, FAR] = [950, 60, 1500];

/** One light that runs out from the ball over yarn, cords and drops, and says that now everything is there. */
export function createWave() {
  /** How far it has come. Null while there is none. */
  let far: number | null = null;
  let told = true;
  return {
    far: () => far ?? -1e4,
    /** How strongly it falls on something so many pixels from the ball. */
    on: (away: number): number => (far === null ? 0 : Math.exp(-(((away - far) / WIDE) ** 2))),
    /** `out` is how much of the yarn is out, and `moves` whether more of it is on its way. True while the light runs. */
    step(out: number, moves: boolean, seconds: number | null): boolean {
      if (seconds === null) {
        [far, told] = [null, out > 0.9 && !moves];
        return false;
      }
      if (far !== null) far = far > FAR ? null : far + QUICK * seconds;
      if (out < 0.9 || moves) told = told && out >= 0.9;
      else if (!told) [far, told] = [0, true];
      return far !== null;
    },
  };
}
