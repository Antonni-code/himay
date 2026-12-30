/** How much larger a drop is under a pointer, how much a press takes of that, and how soon it follows. */
const [MORE, LESS, SOON] = [0.17, 0.12, 15];

/** The drop under a pointer swells a little, and gives way under a press. It comes and goes softly, and never bounces. */
export function createSwell() {
  const much = new Map<number, number>();
  let pressed = false;

  return {
    press(on: boolean) {
      pressed = on;
    },
    /** How large a drop is for its size. */
    at: (slot: number): number => 1 + (much.get(slot) ?? 0),
    /** Without `seconds` at once. True while one is on its way. */
    step(slot: number | null, seconds: number | null): boolean {
      if (slot !== null && !much.has(slot)) much.set(slot, 0);
      const near = seconds === null ? 1 : 1 - Math.exp(-seconds * SOON);
      let moves = false;
      for (const [each, now] of much) {
        const goal = each !== slot ? 0 : MORE - (pressed ? LESS : 0);
        const next = Math.abs(goal - now) < 0.002 ? goal : now + (goal - now) * near;
        if (next !== goal) moves = true;
        if (next || each === slot) much.set(each, next);
        else much.delete(each);
      }
      return moves;
    },
  };
}
