/** Panes of glass at most. Each one costs something at every point of the picture. */
export const PANES = 14;

export type Rect = { x: number; y: number; w: number; h: number };
export type Pane = Rect & {
  id: string;
  round: number;
  /** From 0 to 1: how strongly it blurs. Bars with one bold word on them need less than a card full of text. */
  frost: number;
  /** It is the one for the next step, and has a colour of its own. */
  dyed?: boolean;
  /** What it flows out of when it is new. */
  from?: Rect | undefined;
};
/** How far each edge of a pane that is on its way still is from its place. */
export type Edges = [left: number, top: number, right: number, bottom: number];

type Drop = { pane: Pane; dye: number; now: Edges; speed: Edges; was: Edges; here: number; gone: boolean };

/** Pixels that a pane gets longer at most on its way. More, and one that has far to go would cover everything. */
const STRETCH = 60;
/** How hard the edge in front is pulled, and the one that follows. */
const [LEADS, TRAILS] = [380, 170];

const edges = ({ x, y, w, h }: Rect): Edges => [x, y, x + w, y + h];
const within = (low: number, high: number, value: number) => Math.max(low, Math.min(high, value));
/** The piece of glass that a pane comes out of: no larger than itself, and there where it has the shortest way. */
const piece = (from: Rect, { x, y, w, h }: Rect): Edges => {
  const [wide, high] = [Math.min(from.w, w), Math.min(from.h, h)];
  const left = within(from.x, from.x + from.w - wide, x + (w - wide) / 2);
  const top = within(from.y, from.y + from.h - high, y + (h - high) / 2);
  return [left, top, left + wide, top + high];
};
/** Without a place it came from it opens where it lies. */
const small = ({ x, y, w, h }: Rect): Edges => [x + w * 0.05, y + h * 0.05, x + w * 0.95, y + h * 0.95];

/**
 * Glass that moves like something thick and liquid. The edge that leads is pulled harder than the one that follows, so a
 * pane stretches on its way and draws itself together when it arrives. It never goes too far and comes back.
 */
export function createPanes() {
  let drops: Drop[] = [];
  const shape = new Float32Array(PANES * 4);
  const kind = new Float32Array(PANES * 4);

  /** One edge on its way. */
  const pull = (drop: Drop, i: number, goal: number, h: number) => {
    const gap = goal - (drop.now[i] as number);
    const much = (i < 2 ? gap < 0 : gap > 0) ? LEADS : TRAILS;
    const speed =
      (drop.speed[i] as number) + (much * gap - 2 * Math.sqrt(much) * (drop.speed[i] as number)) * h;
    drop.speed[i] = speed;
    drop.now[i] = (drop.now[i] as number) + speed * h;
    return Math.abs(gap) + Math.abs(speed) * 0.05;
  };
  /** The end that is behind is taken along once a pane has become too long. */
  const hold = (drop: Drop, goal: Edges, i: 0 | 1) => {
    const size = (all: Edges) => (all[i + 2] as number) - (all[i] as number);
    const over = size(drop.now) - Math.max(size(goal), size(drop.was)) - STRETCH;
    if (over <= 0) return;
    const far = (n: number) => Math.abs((goal[n] as number) - (drop.now[n] as number));
    const [late, by] = far(i) > far(i + 2) ? [i, over] : [i + 2, -over];
    drop.now[late] = (drop.now[late] as number) + by;
    drop.speed[late] = drop.speed[late === i ? i + 2 : i] as number;
  };

  return {
    pack() {
      const seen = drops.slice(0, PANES);
      for (const [i, { pane, dye, now, here }] of seen.entries()) {
        const [l, t, r, b] = now;
        const [hw, hh] = [Math.max(1, (r - l) / 2), Math.max(1, (b - t) / 2)];
        shape.set([(l + r) / 2, (t + b) / 2, hw, hh], i * 4);
        kind.set([Math.min(pane.round, hw, hh), here, dye, pane.frost], i * 4);
      }
      return { shape, kind, count: seen.length };
    },
    away() {
      const all = new Map<string, Edges>();
      for (const { pane, now, gone } of drops) {
        const goal = edges(pane);
        const far = now.map((edge, i) => edge - (goal[i] as number)) as Edges;
        if (!gone && far.some((by) => Math.abs(by) > 0.4)) all.set(pane.id, far);
      }
      return all;
    },
    set(panes: Pane[]) {
      for (const drop of drops) drop.gone = !panes.some(({ id }) => id === drop.pane.id);
      for (const pane of panes) {
        const old = drops.find(({ pane: { id } }) => id === pane.id);
        if (old) {
          const [a, b] = [edges(old.pane), edges(pane)];
          if (a.some((edge, i) => Math.abs(edge - (b[i] as number)) > 1)) old.was = [...old.now];
          old.pane = { ...pane, from: old.pane.from };
          continue;
        }
        const now = pane.from ? piece(pane.from, pane) : small(pane);
        const here = pane.from ? 0.6 : 0;
        drops.push({
          pane,
          dye: pane.dyed ? 1 : 0,
          now,
          speed: [0, 0, 0, 0],
          was: [...now],
          here,
          gone: false,
        });
      }
    },
    /** Everything is simply there. */
    settle() {
      drops = drops.filter(({ gone }) => !gone);
      for (const drop of drops) {
        const { pane } = drop;
        Object.assign(drop, { now: edges(pane), speed: [0, 0, 0, 0], here: 1, dye: pane.dyed ? 1 : 0 });
      }
    },
    /** False once every pane has come to rest. */
    step(dt: number): boolean {
      let most = 0;
      const rounds = Math.max(1, Math.ceil(dt / 0.012));
      const h = dt / rounds;
      for (const drop of drops) {
        const { pane, gone } = drop;
        // What closes goes back into what it came from.
        const goal = gone && pane.from ? piece(pane.from, pane) : edges(pane);
        for (let n = 0; n < rounds; n++) {
          for (let i = 0; i < 4; i++) most = Math.max(most, pull(drop, i, goal[i] as number, h));
          for (const i of [0, 1] as const) hold(drop, goal, i);
        }
        const wish = gone ? 0 : 1;
        drop.here += (wish - drop.here) * (1 - Math.exp(-dt * (gone ? 15 : 18)));
        const dyed = pane.dyed ? 1 : 0;
        drop.dye += (dyed - drop.dye) * (1 - Math.exp(-dt * 9));
        most = Math.max(most, Math.abs(wish - drop.here) * 40, Math.abs(dyed - drop.dye) * 40);
      }
      drops = drops.filter(({ gone, here }) => !gone || here > 0.02);
      return most > 0.3;
    },
  };
}
