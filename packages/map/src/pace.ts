/** How many device pixels to draw for each pixel of the page. A slow computer takes the next step down. */
const STEPS = [2, 1.5, 1, 0.7, 0.5];
/** Frames to look at before deciding anything. */
const LOOK = 24;
/** Seconds at the start that say nothing: the browser is still building our programs and laying out the page. */
const WARM = 1.5;

/**
 * Finds out how fine a picture this computer can draw. Some browsers show only 30 pictures a second to save power, however
 * easy the picture is: when a coarser one comes no faster, that is what it is, and the fine one comes back.
 */
export function createPace(ratio: number) {
  const steps = [ratio, ...STEPS.filter((step) => step < ratio)];
  let [at, late, sum, awful, warm] = [0, 0, 0, 0, 0];
  let [before, bad] = [0, 0];
  let settled = false;
  return {
    density: () => steps[at] as number,
    /**
     * The next step down for a picture that took so many times too long. `flat` when there is none left, or when it happens
     * again and even the last step would not be enough. The first time it may be the browser that was busy.
     */
    coarser(over: number): 'changed' | 'flat' {
      [late, sum, awful] = [0, 0, 0];
      const least = steps.at(-1) as number;
      const lost = over * (least / (steps[at] as number)) ** 2 > 1;
      if (at === steps.length - 1 || (bad++ && lost)) return 'flat';
      at++;
      return 'changed';
    },
    /** Takes the seconds since the last frame. `stuck` when hardly any picture comes, whatever the reason. */
    pass(gap: number): 'same' | 'changed' | 'stuck' | 'flat' {
      if (warm < WARM) {
        warm += gap;
        return 'same';
      }
      awful = gap > 0.2 ? awful + 1 : 0;
      if (awful > 2) {
        awful = 0;
        return 'stuck';
      }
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
