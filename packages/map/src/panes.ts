import { PANES } from './gl/glass.ts';

export type Rect = { x: number; y: number; w: number; h: number };
/** One pane of glass. `from` is where it flows out of the first time it is seen. */
export type Pane = Rect & {
  id: string;
  round: number;
  accent?: number;
  from?: Rect | undefined;
};

export type Away = { corner: [x: number, y: number]; middle: [x: number, y: number] };

type Edges = [left: number, top: number, right: number, bottom: number];
/** `was` is how wide and how high it was when it set out. */
type Drop = { pane: Pane; now: Edges; speed: Edges; was: [number, number]; here: number; gone: boolean };

/** Pixels that a pane gets longer at most on its way. More, and one that has far to go would cover everything. */
const STRETCH = 48;

const edges = ({ x, y, w, h }: Rect): Edges => [x, y, x + w, y + h];
const sides = ([l, t, r, b]: Edges): [number, number] => [r - l, b - t];
const within = (low: number, high: number, value: number) => Math.max(low, Math.min(high, value));
/** The piece of glass that a new pane comes out of: no larger than itself, and there where it has the shortest way. */
const piece = (from: Rect, { x, y, w, h }: Rect): Edges => {
  const [wide, high] = [Math.min(from.w, w), Math.min(from.h, h)];
  const left = within(from.x, from.x + from.w - wide, x + (w - wide) / 2);
  const top = within(from.y, from.y + from.h - high, y + (h - high) / 2);
  return [left, top, left + wide, top + high];
};

/**
 * Glass that behaves like liquid. The edge that leads is pulled harder than the one that follows, so a pane on its way
 * stretches, and draws itself together when it arrives.
 */
export function createPanes() {
  let drops: Drop[] = [];
  const shape = new Float32Array(PANES * 4);
  const stuff = new Float32Array(PANES * 4);

  const pack = () => {
    const seen = drops.slice(0, PANES);
    for (const [i, { pane, now, here }] of seen.entries()) {
      const [l, t, r, b] = now;
      const [hw, hh] = [Math.max(1, (r - l) / 2), Math.max(1, (b - t) / 2)];
      shape.set([(l + r) / 2, (t + b) / 2, hw, hh], i * 4);
      stuff.set([Math.min(pane.round, hw, hh), pane.accent ?? 0, here, 0], i * 4);
    }
    return { shape, stuff, count: seen.length };
  };

  return {
    pack,
    /** How far each pane that is on its way still is from its place: its upper left corner, and its middle. */
    away() {
      const all = new Map<string, Away>();
      for (const { pane, now, gone } of drops) {
        const [l, t, r, b] = edges(pane);
        const [dl, dt] = [now[0] - l, now[1] - t];
        const [mx, my] = [(now[0] + now[2] - l - r) / 2, (now[1] + now[3] - t - b) / 2];
        if (!gone && Math.abs(dl) + Math.abs(dt) + Math.abs(mx) + Math.abs(my) > 0.4)
          all.set(pane.id, { corner: [dl, dt], middle: [mx, my] });
      }
      return all;
    },
    set(panes: Pane[]) {
      for (const drop of drops) drop.gone = !panes.some(({ id }) => id === drop.pane.id);
      for (const pane of panes) {
        const old = drops.find(({ pane: { id } }) => id === pane.id);
        if (old) {
          const [a, b] = [edges(old.pane), edges(pane)];
          if (a.some((edge, i) => Math.abs(edge - (b[i] as number)) > 1)) old.was = sides(old.now);
          old.pane = pane;
        } else {
          const [l, t, r, b] = edges(pane);
          const small: Edges = [
            l + (r - l) * 0.04,
            t + (b - t) * 0.04,
            r - (r - l) * 0.04,
            b - (b - t) * 0.04,
          ];
          const now = pane.from ? piece(pane.from, pane) : small;
          const here = pane.from ? 1 : 0;
          drops.push({ pane, now, speed: [0, 0, 0, 0], was: sides(now), here, gone: false });
        }
      }
    },
    settle() {
      drops = drops.filter(({ gone }) => !gone);
      for (const drop of drops) Object.assign(drop, { now: edges(drop.pane), speed: [0, 0, 0, 0], here: 1 });
    },
    /** False once every pane has come to rest. */
    step(h: number): boolean {
      let most = 0;
      for (const drop of drops) {
        const goal = edges(drop.pane);
        for (let i = 0; i < 4; i++) {
          const gap = (goal[i] as number) - (drop.now[i] as number);
          const leads = i < 2 ? gap < 0 : gap > 0;
          const pull = leads ? 420 : 190;
          const speed =
            (drop.speed[i] as number) + (pull * gap - 1.5 * Math.sqrt(pull) * (drop.speed[i] as number)) * h;
          drop.speed[i] = speed;
          drop.now[i] = (drop.now[i] as number) + speed * h;
          most = Math.max(most, Math.abs(gap) + Math.abs(speed) * 0.05);
        }
        for (const i of [0, 1] as const) {
          const most = Math.max((goal[i + 2] as number) - (goal[i] as number), drop.was[i]) + STRETCH;
          const over = (drop.now[i + 2] as number) - (drop.now[i] as number) - most;
          if (over <= 0) continue;
          // The end that is behind is taken along.
          const low = Math.abs((goal[i] as number) - (drop.now[i] as number));
          const high = Math.abs((goal[i + 2] as number) - (drop.now[i + 2] as number));
          const [late, by] = low > high ? [i, over] : [i + 2, -over];
          drop.now[late] = (drop.now[late] as number) + by;
          drop.speed[late] = drop.speed[late === i ? i + 2 : i] as number;
        }
        const wish = drop.gone ? 0 : 1;
        drop.here += (wish - drop.here) * (1 - Math.exp(-h * (drop.gone ? 26 : 16)));
        most = Math.max(most, Math.abs(wish - drop.here) * 40);
      }
      drops = drops.filter(({ gone, here }) => !gone || here > 0.02);
      return most > 0.3;
    },
  };
}
