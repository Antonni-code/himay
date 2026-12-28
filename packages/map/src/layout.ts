import { forceCollide, forceSimulation, forceX, forceY, type SimulationNodeDatum } from 'd3-force';
import { type Box, type Bundle, chance, type Mark, type Placed } from './types.ts';

type Node = SimulationNodeDatum & { x: number; y: number; r: number; tx: number; ty: number; self: boolean };

export type LayoutInput = { marks: Mark[]; box: Box; from?: Pick<Placed, 'ids' | 'x' | 'y'> };

const TURN = Math.PI * 2;

/** The site's own requests gather in the middle, everyone else's around it, one bundle per owner. */
export function layout({ marks, box, from }: LayoutInput): Placed {
  const width = Math.max(1, box.w - box.l - box.r);
  const height = Math.max(1, box.h - box.t - box.b);
  const cx = box.l + width / 2;
  const cy = box.t + height / 2;
  const small = Math.min(width, height);
  const unit = Math.max(0.5, Math.min(1.25, small / 620));
  // A page with few requests gets bigger marks, so it is as easy to read and to touch as a busy one.
  const grain = Math.max(1.7, Math.min(7, 1.7 * Math.sqrt(200 / Math.max(1, marks.length))));
  const radius = (bytes: number) => Math.min(34, grain + 13 * Math.sqrt(Math.max(0, bytes) / 4e5)) * unit;

  const bundles = around(marks, { cx, cy, width, height, small });
  const place = new Map(bundles.map((bundle) => [bundle.owner, bundle]));
  const before = new Map(from?.ids.map((id, at) => [id, at]));
  // With nobody around it the ball may take the room itself.
  const alone = bundles.length === 0;
  const home = spread(marks, radius, small * (alone ? 0.17 : 0.115));
  const nodes = marks.map((mark, at): Node => {
    const [hx, hy] = home.get(at) ?? [0, 0];
    const { x: tx, y: ty } = place.get(mark.owner) ?? { x: cx + hx, y: cy + hy };
    const old = before.get(mark.id);
    const turn = chance(mark.id) * TURN;
    const far = chance(mark.id, 1) * 30;
    const x = old === undefined ? tx + Math.cos(turn) * far : (from?.x[old] as number);
    const y = old === undefined ? ty + Math.sin(turn) * far : (from?.y[old] as number);
    return { x, y, tx, ty, r: radius(mark.bytes), self: mark.self };
  });

  const clear = small * 0.3 + 32 * unit;
  const pull = (node: Node) => (node.self ? 0.07 : 0.12);
  const simulation = forceSimulation(nodes)
    .stop()
    .force('x', forceX<Node>((node) => node.tx).strength(pull))
    .force('y', forceY<Node>((node) => node.ty).strength(pull))
    .force('collide', forceCollide<Node>((node) => node.r + (node.self ? 0.8 : 1.5) * unit).iterations(3))
    .force('core', () => {
      for (const node of nodes) {
        if (node.self) continue;
        const dx = node.x - cx;
        const dy = node.y - cy;
        const far = Math.hypot(dx, dy) || 1;
        if (far >= clear) continue;
        node.x = cx + (dx / far) * clear;
        node.y = cy + (dy / far) * clear;
      }
    });
  simulation.tick(from ? 60 : 140);

  const x = Float32Array.from(nodes, (node) => node.x);
  const y = Float32Array.from(nodes, (node) => node.y);
  const r = Float32Array.from(nodes, (node) => node.r);
  let inner = 0;
  for (const node of nodes)
    if (node.self) inner = Math.max(inner, Math.hypot(node.x - cx, node.y - cy) + node.r);
  const core = Math.max(inner + 9 * unit, small * (alone ? 0.21 : 0.15));
  label(bundles, { x, y, r }, cx, cy, width);
  return {
    ids: marks.map(({ id }) => id),
    x,
    y,
    r,
    core: { x: cx, y: cy, r: core, unit, ball: Math.max(core * 1.2, small * 0.4) },
    bundles,
  };
}

/** The site's own marks lie all over the ball, small ones in the middle and heavy ones further out. */
function spread(marks: Mark[], radius: (bytes: number) => number, least: number) {
  const own = marks.flatMap(({ self, bytes }, at) => (self ? [{ at, r: radius(bytes) }] : []));
  own.sort((a, b) => a.r - b.r || a.at - b.at);
  const wide = Math.max(least, Math.sqrt(own.reduce((sum, { r }) => sum + (r + 1) ** 2, 0)) * 1.1);
  return new Map(
    own.map(({ at }, i) => {
      const far = wide * Math.sqrt((i + 0.5) / own.length) * 0.92;
      return [at, [Math.cos(i * 2.4) * far, Math.sin(i * 2.4) * far]] as const;
    }),
  );
}

type Room = { cx: number; cy: number; width: number; height: number; small: number };

/** Shares the circle between owners by how many requests they have. Neighbours in time end up near each other. */
function around(marks: Mark[], { cx, cy, width, height, small }: Room): Bundle[] {
  const byOwner = new Map<string, number[]>();
  marks.forEach((mark, at) => {
    if (mark.self) return;
    const list = byOwner.get(mark.owner);
    if (list) list.push(at);
    else byOwner.set(mark.owner, [at]);
  });
  const order: [string, number[]][] = [];
  for (const [at, entry] of [...byOwner].entries()) {
    if (at % 2) order.unshift(entry);
    else order.push(entry);
  }
  const share = (list: number[]) => Math.sqrt(list.length) + 2.6;
  const total = order.reduce((sum, [, list]) => sum + share(list), 0);
  const narrow = width < 520;
  const reachX = narrow
    ? width / 2 - 26
    : Math.max(small * 0.3, width / 2 - Math.min(150, width * 0.2) * 0.72);
  const reachY = height / 2 - (narrow ? 34 : 48);
  let angle = -Math.PI / 2 - 0.35;
  return order.map(([owner, list]) => {
    const wide = (share(list) / total) * TURN;
    const at = angle + wide / 2;
    angle += wide;
    return {
      owner,
      x: cx + Math.cos(at) * reachX * 0.78,
      y: cy + Math.sin(at) * reachY * 0.8,
      label: { x: 0, y: 0, align: 'center' as const },
      marks: list,
      edges: [0, 0, 0, 0],
    };
  });
}

function label(
  bundles: Bundle[],
  { x, y, r }: Pick<Placed, 'x' | 'y' | 'r'>,
  cx: number,
  cy: number,
  width: number,
): void {
  for (const bundle of bundles) {
    const edge = (sign: 1 | -1, axis: Float32Array) =>
      sign * Math.max(...bundle.marks.map((at) => sign * (axis[at] as number) + (r[at] as number)));
    const [left, right, top, bottom] = [edge(-1, x), edge(1, x), edge(-1, y), edge(1, y)];
    bundle.edges = [left, top, right, bottom];
    const middle = (left + right) / 2;
    const beside = width >= 520 && Math.abs(middle - cx) > width * 0.16;
    const onRight = middle > cx;
    const below = (top + bottom) / 2 > cy;
    bundle.label = beside
      ? { x: onRight ? right + 9 : left - 9, y: (top + bottom) / 2 - 3, align: onRight ? 'left' : 'right' }
      : { x: middle, y: below ? bottom + 19 : top - 24, align: 'center' };
  }
}
