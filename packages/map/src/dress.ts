import { isRed, type Look } from './draw.ts';
import type { Rgb } from './gl/painter.ts';
import type { Scene } from './scene.ts';
import { K } from './strands.ts';
import { chance, isWhole } from './types.ts';
import { soft } from './vector.ts';

export type Tones = { paper: Rgb; pane: Rgb; accent: Rgb; leak: Rgb; yarn: Rgb; dark: boolean };

/** Slot, length, red, green, blue, width, fade, dash, pulse, lift: one row per strand. */
const ROW = 10;
const BEAD_ROW = 9;
/** How far the ball steps back while something on it is picked. Enough to see what is meant, still clearly a ball. */
const QUIET = 0.2;

/** Decides what every strand and bead wears. Changes flow in, so focus moves like light and not like a switch. */
export function createDress() {
  let threads = new Float32Array(0);
  /** Only the rows that can be seen, for the graphics card. */
  let shown = new Float32Array(0);
  let many = 0;
  let beads = new Float32Array(0);
  let faded = new Float32Array(0);
  let count = 0;
  let known = 0;
  let ball = { whole: 1, quiet: 0 };

  return {
    threads: () => ({ data: shown, count: many }),
    ball: () => ball,
    /** Returns false once every colour is what it should be. */
    wear(scene: Scene, look: Look, tones: Tones, seconds: number | null): boolean {
      const { strands } = scene;
      const need = strands.count();
      if (threads.length < need * ROW) {
        const wider = new Float32Array(need * ROW * 2);
        wider.set(threads);
        threads = wider;
        shown = new Float32Array(wider.length);
      }
      const ease = seconds === null ? 1 : 1 - Math.exp(-seconds * 9);
      let most = 0;
      const worn = new Set<number>();
      const put = (slot: number, tone: Rgb, width: number, fade: number, dash = 0, pulse = -1, lift = 0) => {
        worn.add(slot);
        const o = slot * ROW;
        // A thread that was not there a moment ago does not fade in from the colour of another one.
        const fresh = slot >= known || !threads[o + 5] ? 1 : ease;
        for (let i = 0; i < 5; i++) {
          const goal = i < 3 ? (tone[i] as number) : i === 3 ? width : fade;
          const at = threads[o + 2 + i] as number;
          threads[o + 2 + i] = at + (goal - at) * fresh;
          most = Math.max(most, Math.abs(goal - at) / (i === 3 ? 8 : 1));
        }
        threads[o] = slot;
        threads[o + 1] = lengthOf(strands.points(), slot);
        threads[o + 7] = dash;
        threads[o + 8] = pulse;
        threads[o + 9] = lift;
      };

      const thick = scene.thick();
      const whole = isWhole(look.phase);
      const marks = scene.marks();
      const quiet = look.hot || look.lens ? QUIET : 0;
      const toward = (from: number, to: number) => (count ? from + (to - from) * ease : to);
      ball = { whole: toward(ball.whole, whole ? 1 : 0), quiet: toward(ball.quiet, quiet) };
      put(scene.lead, whole ? tones.accent : tones.yarn, Math.max(3, thick * 0.98), quiet, 0, -1, thick);
      const unit = scene.placed()?.core.unit ?? 1;
      const crowd = Math.max(0.42, Math.min(1, Math.sqrt(90 / Math.max(1, marks.length))));
      marks.forEach((mark, at) => {
        const slot = scene.slotOf(at);
        const off = scene.off(slot);
        const hot = look.hot?.has(mark.id) ?? false;
        const red = !whole && isRed(mark, look);
        // The site's own threads are the ball. One of them shows only when there is something to say about it.
        if (!off || (mark.self && !hot && !red)) return;
        const heavy = Math.min(1, Math.sqrt(mark.bytes / 6e5));
        const back = look.hot && !hot;
        // Yarn stays yarn: it leaves as thick as it was wound, and only gets finer as it is drawn out.
        const drawn = Math.max(0, off * 2 - 1);
        const fine = (4 + 6 * heavy + (hot ? 1.6 : 0) + (red ? 0.8 : 0)) * unit * crowd;
        const width = mark.self ? thick : thick + (Math.min(thick, fine) - thick) * drawn;
        const tone = red ? tones.leak : hot ? tones.accent : tones.yarn;
        const sends = look.clock !== null && red && !mark.self && !back && mark.leak === 'confirmed';
        put(
          slot,
          tone,
          width,
          back ? (red ? 0.4 : mark.self ? 0.35 : 0.6) : 0,
          red && mark.leak === 'possible' ? 1 : 0,
          sends ? chance(mark.id, 3) : -1,
          thick * (1.2 + (at % 9) * 0.1 + (hot || red ? 1 : 0)),
        );
      });
      // What is on the ball is part of it, and what belonged to another page is gone.
      many = 0;
      for (let slot = 0; slot < need; slot++) {
        if (worn.has(slot)) shown.set(threads.subarray(slot * ROW, (slot + 1) * ROW), many++ * ROW);
        else threads[slot * ROW + 5] = 0;
      }
      count = need;
      known = need;
      return most > 0.02 && seconds !== null;
    },
    /** One bead for every mark that has started. */
    beads(scene: Scene, look: Look, tones: Tones, seconds: number | null) {
      const marks = scene.marks();
      if (beads.length < marks.length * BEAD_ROW) {
        beads = new Float32Array(marks.length * BEAD_ROW);
        faded = new Float32Array(marks.length);
      }
      const radius = scene.placed()?.r;
      const ease = seconds === null ? 1 : 1 - Math.exp(-seconds * 9);
      let many = 0;
      const plain = shade(tones.yarn, tones.dark ? 0.95 : 0.8);
      if (!isWhole(look.phase) && radius)
        marks.forEach((mark, at) => {
          if (mark.start > look.time) return;
          const hot = look.hot?.has(mark.id);
          const red = isRed(mark, look);
          const goal = !look.hot || hot ? 0 : red ? 0.4 : 0.55;
          faded[at] = (faded[at] as number) + (goal - (faded[at] as number)) * ease;
          const arrived = mark.end !== null && mark.end <= look.now;
          const tone = red ? tones.leak : hot ? tones.accent : plain;
          const o = many++ * BEAD_ROW;
          beads.set(scene.strands.end(scene.slotOf(at)), o);
          // A drop forms on the thread, it is not suddenly there.
          beads[o + 3] = (radius[at] as number) * soft(0, 0.4, scene.off(scene.slotOf(at)));
          beads.set(tone, o + 4);
          beads[o + 7] = faded[at] as number;
          beads[o + 8] = arrived ? (mark.members.length > 1 ? 2 : 0) : 1;
        });
      return { data: beads, count: many };
    },
  };
}

const shade = ([r, g, b]: Rgb, by: number): Rgb => [r * by, g * by, b * by];

function lengthOf(points: Float32Array, slot: number): number {
  let sum = 0;
  for (let k = 1; k < K; k++) {
    const j = (slot * K + k) * 4;
    const x = (points[j] as number) - (points[j - 4] as number);
    const y = (points[j + 1] as number) - (points[j - 3] as number);
    const z = (points[j + 2] as number) - (points[j - 2] as number);
    sum += Math.sqrt(x * x + y * y + z * z);
  }
  return sum;
}
