import { forceCollide, forceSimulation, forceX, forceY, type SimulationNodeDatum } from 'd3-force';
import { THREAD } from './ball.ts';
import { type Coil, lies, ruler, string, TURN } from './coil.ts';
import { type Box, type Bundle, chance, type Mark, type Placed } from './types.ts';

type Node = SimulationNodeDatum & { x: number; y: number; r: number; tx: number; ty: number; at: number };

export type LayoutInput = { marks: Mark[]; box: Box; from?: Pick<Placed, 'ids' | 'x' | 'y'> };

/** The site's own requests hang along the yarn that lies around the ball, everyone else's around it, one bundle per owner. */
export function layout({ marks, box, from }: LayoutInput): Placed {
  const width = Math.max(1, box.w - box.l - box.r);
  const height = Math.max(1, box.h - box.t - box.b);
  const cx = box.l + width / 2;
  const cy = box.t + height / 2;
  const small = Math.min(width, height);
  const unit = Math.max(0.5, Math.min(1.25, small / 620));
  // A page with few requests gets bigger marks, so it is as easy to read and to touch as a busy one.
  const others = marks.reduce((sum, { self }) => sum + (self ? 0 : 1), 0);
  const grain = Math.max(2, Math.min(9, 1.9 * Math.sqrt(200 / Math.max(1, others))));
  const heavy = (bytes: number) => 13 * Math.sqrt(Math.min(1, Math.max(0, bytes) / 1e6));
  const radius = (bytes: number) => (grain + heavy(bytes)) * unit;

  const bundles = around(marks, { cx, cy, width, height, small });
  const [ball, core] = [small * 0.4, small * 0.088];
  const thick = ball * THREAD;
  const coil = room({ width, height, small }, core, thick, bundles.length === 0);

  // The yarn is one line, so the order in which the page asked for its files can be read along it.
  const own = marks.flatMap(({ self }, at) => (self ? [at] : []));
  own.sort((a, b) => (marks[a] as Mark).start - (marks[b] as Mark).start || a - b);
  const { whole, at: angle } = ruler(coil);
  // Never so small that the yarn would not fit through.
  const sizes = own.map((at) => thick * 0.8 + heavy((marks[at] as Mark).bytes) * unit);
  const { fit, along: places } = string(
    own.map((at) => (marks[at] as Mark).id),
    sizes,
    whole,
  );
  const [x, y, r, along] = [0, 1, 2, 3].map(() => new Float32Array(marks.length)) as [
    Float32Array<ArrayBuffer>,
    Float32Array<ArrayBuffer>,
    Float32Array<ArrayBuffer>,
    Float32Array<ArrayBuffer>,
  ];
  own.forEach((at, i) => {
    along[at] = places[i] as number;
    const [dx, dy] = lies(coil, angle((places[i] as number) * whole));
    [x[at], y[at], r[at]] = [cx + dx, cy + dy, (sizes[i] as number) * fit];
  });

  const place = new Map(bundles.map((bundle) => [bundle.owner, bundle]));
  const before = new Map(from?.ids.map((id, at) => [id, at]));
  const nodes = marks.flatMap((mark, at): Node[] => {
    if (mark.self) return [];
    const { x: tx, y: ty } = place.get(mark.owner) as Bundle;
    const old = before.get(mark.id);
    const turn = chance(mark.id) * TURN;
    const far = chance(mark.id, 1) * 30;
    const px = old === undefined ? tx + Math.cos(turn) * far : (from?.x[old] as number);
    const py = old === undefined ? ty + Math.sin(turn) * far : (from?.y[old] as number);
    return [{ x: px, y: py, tx, ty, r: radius(mark.bytes), at }];
  });
  const free = 26 * unit;
  const simulation = forceSimulation(nodes)
    .stop()
    .force('x', forceX<Node>((node) => node.tx).strength(0.12))
    .force('y', forceY<Node>((node) => node.ty).strength(0.12))
    .force('collide', forceCollide<Node>((node) => node.r + 1.5 * unit).iterations(3))
    .force('coil', () => {
      for (const node of nodes) {
        const [dx, dy] = [node.x - cx, node.y - cy];
        const far = Math.hypot(dx / (coil.x + free), dy / (coil.y + free)) || 1;
        if (far >= 1) continue;
        node.x = cx + dx / far;
        node.y = cy + dy / far;
      }
    });
  simulation.tick(from ? 60 : 140);
  for (const node of nodes) [x[node.at], y[node.at], r[node.at]] = [node.x, node.y, node.r];
  label(bundles, { x, y, r }, cx, cy, width);
  return {
    ids: marks.map(({ id }) => id),
    x,
    y,
    r,
    along,
    core: { x: cx, y: cy, r: core, unit, ball, coil },
    bundles,
  };
}

type Room = { cx: number; cy: number; width: number; height: number; small: number };

/** How much of the table the yarn takes. With nobody around it, nearly all of it. */
function room(
  { width, height, small }: Pick<Room, 'width' | 'height' | 'small'>,
  core: number,
  thick: number,
  alone: boolean,
): Coil {
  const least = small * (alone ? 0.39 : 0.295);
  const reach = (side: number) => Math.max(least, Math.min(least * 1.34, side * (alone ? 0.4 : 0.26)));
  const [x, y] = [reach(width), reach(height)];
  const inner = (core * 1.12 + thick * 1.6) / Math.min(x, y);
  const turns = Math.max(2.2, Math.min(5, ((1 - inner) * Math.min(x, y)) / (thick * 2.4)));
  return { x, y, inner, turns };
}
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
      x: cx + Math.cos(at) * reachX * 0.87,
      y: cy + Math.sin(at) * reachY * 0.86,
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
