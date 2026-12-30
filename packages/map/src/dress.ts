import { plyFor, plyOf, runners, stateOf } from './cord-look.ts';
import { isRed, type Look } from './draw.ts';
import { yarnOf } from './dye.ts';
import type { Rgb } from './gl/frame.ts';
import { createJelly } from './jelly.ts';
import type { Scene } from './scene.ts';
import { K } from './strands.ts';
import { isWhole } from './types.ts';

export type Tones = {
  paper: Rgb;
  pane: Rgb;
  accent: Rgb;
  leak: Rgb;
  /** The raw wool of the site itself, and all yarns there are, that one first. */
  yarn: Rgb;
  yarns: Rgb[];
  dark: boolean;
};

/** Slot, length, the strands before and after, red, green, blue, width, fade, red plies, pulse, lift: one row per strand. */
const ROW = 12;
const BEAD_ROW = 12;
/** How far cords and drops step back while something else is picked, and how far those that leak do. */
const [BACK, LESS] = [0.55, 0.35];
/** What lies over what on the table, in thicknesses of the yarn: cords, the long yarn, a picked piece of it, drops. */
const OVER = { cord: 0.5, rope: 1.3, piece: 1.7, link: 2.2, drop: 2.6 };

type More = { ply: number; pulse: number; parts: number[]; part: number; piece: boolean };

/** Decides what every strand and bead wears. Changes flow in, so focus moves like light and not like a switch. */
export function createDress() {
  let threads = new Float32Array(0);
  /** Only the rows that can be seen, for the graphics card. */
  let shown = new Float32Array(0);
  let many = 0;
  let beads = new Float32Array(0);
  let faded = new Float32Array(0);
  let known = 0;
  const jelly = createJelly();
  let ease = 1;

  return {
    threads: () => ({ data: shown, count: many }),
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
      ease = seconds === null ? 1 : 1 - Math.exp(-seconds * 9);
      let most = 0;
      const worn = new Set<number>();
      const put = (
        slot: number,
        tone: Rgb,
        width: number,
        fade: number,
        lift: number,
        more: Partial<More> = {},
      ) => {
        const { ply = 0, pulse = -1, parts, part = 0, piece = false } = more;
        worn.add(slot);
        const o = slot * ROW;
        // A thread that was not there a moment ago does not fade in from the colour of another one.
        const fresh = slot >= known || !threads[o + 7] ? 1 : ease;
        for (let i = 0; i < 5; i++) {
          const goal = i < 3 ? (tone[i] as number) : i === 3 ? width : fade;
          const at = threads[o + 4 + i] as number;
          threads[o + 4 + i] = at + (goal - at) * fresh;
          most = Math.max(most, Math.abs(goal - at) / (i === 3 ? 8 : 1));
        }
        threads[o] = slot;
        // A part of something longer carries its lengths with it.
        const long = parts ? 0 : lengthOf(strands.points(), slot);
        threads[o + 1] = parts ? -1 : piece ? -2 - long : long;
        threads[o + 2] = parts?.[part - 1] ?? -1;
        threads[o + 3] = parts?.[part + 1] ?? -1;
        threads[o + 9] = ply;
        threads[o + 10] = pulse;
        threads[o + 11] = lift;
      };

      const thick = scene.thick();
      const whole = isWhole(look.phase);
      const marks = scene.marks();
      const parts = scene.rope.slots;
      for (const [part, slot] of parts.entries())
        put(slot, tones.yarn, Math.max(3, thick), 0, thick * OVER.rope, { parts, part });
      if (!whole)
        for (const cord of scene.cords.all()) {
          const { red, sure, hot } = stateOf(cord, marks, look);
          const parts = cord.slots.slice(0, cord.used);
          const fade = look.hot && !hot ? (red ? LESS : BACK) : 0;
          const lift = thick * (OVER.cord + (hot || red ? 0.5 : 0));
          // It keeps its colour, whatever is picked: that is who it belongs to.
          const tone = tones.yarns[yarnOf(cord.bundle.dye)] as Rgb;
          for (const [part, slot] of parts.entries())
            put(slot, tone, plyOf(scene, cord), fade, lift, { ply: plyFor(red, sure), parts, part });
        }
      for (const slot of scene.links.slots())
        put(slot, tones.accent, Math.max(2, thick * 0.24), 0, thick * OVER.link);
      marks.forEach((mark, at) => {
        const slot = scene.slotOf(at);
        // The site's own files hang on the one long yarn. What carries something out is dyed there.
        if (!mark.self || !scene.off(slot) || whole || !isRed(mark, look)) return;
        scene.piece(at);
        const fade = look.hot && !look.hot.has(mark.id) ? LESS : 0;
        const ply = plyFor(true, mark.leak === 'confirmed');
        put(slot, tones.yarn, Math.max(3, thick), fade, thick * OVER.piece, { ply, piece: true });
      });
      // What belonged to another page is gone.
      many = 0;
      for (let slot = 0; slot < need; slot++) {
        if (worn.has(slot)) shown.set(threads.subarray(slot * ROW, (slot + 1) * ROW), many++ * ROW);
        else threads[slot * ROW + 7] = 0;
      }
      known = need;
      const shakes = jelly.step(scene, look, seconds);
      return (most > 0.02 || shakes) && seconds !== null;
    },
    /** One bead for every mark that has started. */
    beads(scene: Scene, look: Look, tones: Tones) {
      const marks = scene.marks();
      const more = isWhole(look.phase) ? [] : runners(scene, look);
      const need = (marks.length + more.length) * BEAD_ROW;
      if (beads.length < need) {
        beads = new Float32Array(need * 2);
        faded = new Float32Array((need * 2) / BEAD_ROW);
      }
      const radius = scene.placed()?.r;
      let many = 0;
      if (!isWhole(look.phase) && radius)
        marks.forEach((mark, at) => {
          const slot = scene.slotOf(at);
          const off = scene.off(slot);
          if (mark.start > look.time || !off) return;
          const hot = look.hot?.has(mark.id);
          const red = isRed(mark, look);
          const goal = !look.hot || hot ? 0 : red ? LESS : BACK;
          faded[at] = (faded[at] as number) + (goal - (faded[at] as number)) * ease;
          const arrived = mark.end !== null && mark.end <= look.now;
          const o = many++ * BEAD_ROW;
          const spot = scene.strands.end(slot);
          beads.set(spot, o);
          // A drop forms on the thread, it is not suddenly there.
          beads[o + 3] =
            (radius[at] as number) * scene.swollen(slot) * (1 + 0.16 * scene.lit(spot[0], spot[1]));
          beads.set(red ? tones.leak : hot ? tones.accent : tones.yarn, o + 4);
          beads[o + 7] = faded[at] as number;
          beads[o + 8] = arrived ? (mark.members.length > 1 ? 2 : 0) : 1;
          beads[o + 9] = scene.thick() * OVER.drop;
          beads.set(jelly.form(slot, scene.strands.points()), o + 10);
        });
      for (const { at, r } of more)
        beads.set([...at, r, ...tones.leak, 0, 0, scene.thick() * OVER.drop, 0, 0], many++ * BEAD_ROW);
      return { data: beads, count: many };
    },
  };
}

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
