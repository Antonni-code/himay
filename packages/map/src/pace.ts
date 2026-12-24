/** How many device pixels to draw for each pixel of the page. A slow computer takes the next step down. */
const STEPS = [2, 1.5, 1, 0.7];
/** Frames to look at before deciding anything. */
const LOOK = 24;

/**
 * Finds out how fine a picture this computer can draw. Some browsers show only 30 pictures a second to save power, however
 * easy the picture is: when a coarser one comes no faster, that is what it is, and the fine one comes back.
 */
export function createPace(ratio: number) {
  const steps = [ratio, ...STEPS.filter((step) => step < ratio)];
  let [at, late, sum, awful] = [0, 0, 0, 0];
  let before = 0;
  let settled = false;
  return {
    density: () => steps[at] as number,
    /** Takes the seconds since the last frame. `flat` when space is too much for this computer. */
    pass(gap: number): 'same' | 'changed' | 'flat' {
      awful = gap > 0.2 ? awful + 1 : 0;
      if (awful > 2) return 'flat';
      if (settled || gap > 0.2) return 'same';
      if (gap < 0.026) {
        late = Math.max(0, late - 1);
        if (!late) sum = 0;
        return 'same';
      }
      late++;
      sum += gap;
      if (late < LOOK) return 'same';
      const mean = sum / late;
      [late, sum] = [0, 0];
      if (before && mean > before * 0.85 && mean < 0.05) {
        settled = true;
        at = 0;
        return 'changed';
      }
      if (at === steps.length - 1) {
        settled = true;
        return mean > 0.05 ? 'flat' : 'same';
      }
      before = mean;
      at++;
      return 'changed';
    },
  };
}
