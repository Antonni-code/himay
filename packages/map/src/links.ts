import { K, type Path, type Strands } from './strands.ts';
import type { Mark } from './types.ts';
import { type Point, soft } from './vector.ts';

/** Seconds a thread needs from the file that asked to what it asked for. */
const GROWS = 0.38;

type Link = { slot: number; off: number; from: Point; to: Point };
export type Ends = { from: Point; to: Point };

export const NOBODY: Map<string, Ends> = new Map();
/** The most threads for one file, or nothing could be told apart again. */
const MANY = 24;

/**
 * Who asked for one file, up to the page itself, and what that file asked for: a thread each. Another service gets no more than
 * one. Never the threads of all files at once: that was a tangle over everything, and said nothing.
 */
export function askers(
  marks: Mark[],
  time: number,
  index: Map<string, number>,
  spot: (at: number) => Point,
  about: string,
): Map<string, Ends> {
  const wanted = new Map<string, Ends>();
  const out = (id: string | null | undefined): number | undefined => {
    const at = id ? index.get(id) : undefined;
    return at !== undefined && (marks[at] as Mark).start <= time ? at : undefined;
  };
  const here = out(about);
  if (here === undefined) return wanted;
  for (let at = here; wanted.size < MANY; ) {
    const from = out((marks[at] as Mark).parent);
    if (from === undefined) break;
    const key = `${(marks[from] as Mark).id} ${(marks[at] as Mark).id}`;
    // Files drawn as one drop can have asked for each other.
    if (wanted.has(key)) break;
    wanted.set(key, { from: spot(from), to: spot(at) });
    at = from;
  }
  // Everybody knows that the page itself asks for things.
  if (!(marks[here] as Mark).parent) return wanted;
  for (const [at, { id, parent, owner, start }] of marks.entries()) {
    if (parent !== about || start > time || wanted.size >= MANY) continue;
    const key = `${about} ${marks[here]?.owner === owner ? id : owner}`;
    if (!wanted.has(key)) wanted.set(key, { from: spot(here), to: spot(at) });
  }
  return wanted;
}

/** Threads that show which file asked for something from somebody else. They are there only while someone looks at them. */
export function createLinks(strands: Strands) {
  const known = new Map<string, Link>();
  const spare: number[] = [];
  const path: Path = new Float32Array(K * 3);

  return {
    slots: (): number[] => [...known.values()].map(({ slot }) => slot),
    clear() {
      for (const { slot } of known.values()) spare.push(slot);
      known.clear();
    },
    /** Draws every wanted thread out, and the others back in. True while one is on its way. */
    move(wanted: Map<string, Ends>, seconds: number | null): boolean {
      let moves = false;
      for (const [key, ends] of wanted) {
        const link = known.get(key);
        if (link) Object.assign(link, ends);
        else known.set(key, { slot: spare.pop() ?? strands.add(), off: 0, ...ends });
      }
      for (const [key, link] of known) {
        const goal = wanted.has(key) ? 1 : 0;
        if (seconds === null) link.off = goal;
        else link.off += Math.max(-seconds / GROWS, Math.min(seconds / GROWS, goal - link.off));
        if (link.off !== goal) moves = true;
        if (!link.off && !goal) {
          known.delete(key);
          spare.push(link.slot);
        }
      }
      return moves;
    },
    pose(lift: number) {
      for (const { slot, off, from, to } of known.values()) {
        const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
        const bend = [(from[0] + to[0]) / 2 + dy * 0.28, (from[1] + to[1]) / 2 - dx * 0.28, lift] as const;
        for (let k = 0; k < K; k++) {
          const t = (soft(0, 1, off) * k) / (K - 1);
          const s = 1 - t;
          for (const n of [0, 1, 2] as const)
            path[k * 3 + n] = from[n] * s * s + 2 * bend[n] * s * t + to[n] * t * t;
        }
        strands.lay(slot, path);
        strands.settle(slot);
      }
    },
  };
}
