/** Milliseconds that the first sharp ball may take, and in which the drawing then appears. */
const [LATE, FADE] = [1500, 320];

/**
 * The flat drawing is only shown once its ball is sharp. The threads that draw it need a moment to start, and a blurred ball
 * that snaps into focus looks broken.
 */
export function createArrival() {
  let [asked, came] = [0, 0];
  let over = false;
  return {
    /**
     * How much of the drawing can be seen, from 0 to 1. `sharp` says that the ball is ready, `before` that something was
     * drawn before this: then nothing may vanish.
     */
    now(at: number, sharp: boolean, before = false): number {
      over ||= before;
      if (over) return 1;
      asked ||= at;
      if (!came && (sharp || at - asked > LATE)) came = at;
      const seen = came ? Math.min(1, (at - came) / FADE) : 0;
      over = seen === 1;
      return seen;
    },
  };
}
