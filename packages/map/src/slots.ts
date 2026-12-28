import type { Strands } from './strands.ts';
import type { Mark } from './types.ts';

/** Which strand belongs to which mark. `forget` is told of every strand that is free for another one. */
export function createSlots(strands: Strands, forget: (slot: number) => void) {
  const slots = new Map<string, number>();
  const spare: number[] = [];
  const free = (slot: number) => {
    forget(slot);
    spare.push(slot);
  };

  return {
    of: (id: string): number => slots.get(id) as number,
    clear() {
      for (const slot of slots.values()) free(slot);
      slots.clear();
    },
    /**
     * Gives every new mark a strand. A busy page is grouped anew all the time: a thread that already hangs at its owner
     * then goes on for another mark of the same one.
     */
    take(before: Mark[], next: Mark[]) {
      const ids = new Set(next.map(({ id }) => id));
      const idle = new Map<string, number[]>();
      for (const { id, owner } of before) {
        const slot = slots.get(id);
        if (ids.has(id) || slot === undefined) continue;
        slots.delete(id);
        idle.set(owner, [...(idle.get(owner) ?? []), slot]);
      }
      for (const { id, owner } of next)
        if (!slots.has(id)) slots.set(id, idle.get(owner)?.pop() ?? spare.pop() ?? strands.add());
      for (const slot of [...idle.values()].flat()) free(slot);
    },
  };
}
