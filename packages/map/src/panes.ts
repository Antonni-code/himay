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
type Drop = { pane: Pane; now: Edges; speed: Edges; here: number; gone: boolean };

const edges = ({ x, y, w, h }: Rect): Edges => [x, y, x + w, y + h];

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
        if (old) old.pane = pane;
        else {
          const [l, t, r, b] = edges(pane);
          const small: Edges = [
            l + (r - l) * 0.04,
            t + (b - t) * 0.04,
            r - (r - l) * 0.04,
            b - (b - t) * 0.04,
          ];
          const now = pane.from ? edges(pane.from) : small;
          drops.push({ pane, now, speed: [0, 0, 0, 0], here: pane.from ? 1 : 0, gone: false });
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
        const wish = drop.gone ? 0 : 1;
        drop.here += (wish - drop.here) * (1 - Math.exp(-h * (drop.gone ? 26 : 16)));
        most = Math.max(most, Math.abs(wish - drop.here) * 40);
      }
      drops = drops.filter(({ gone, here }) => !gone || here > 0.02);
      return most > 0.3;
    },
  };
}
