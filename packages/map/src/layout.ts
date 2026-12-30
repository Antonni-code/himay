import { forceCollide, forceSimulation, forceX, forceY, type SimulationNodeDatum } from 'd3-force';
import { THREAD } from './ball.ts';
import { type Coil, lengthOf, string, TURN } from './coil.ts';
import { type Curl, span } from './curl.ts';
import { dyes } from './dye.ts';
import { type Box, type Bundle, chance, type Mark, type Placed } from './types.ts';

type Node = SimulationNodeDatum & { x: number; y: number; r: number; tx: number; ty: number; bundle: Bundle };

export type LayoutInput = { marks: Mark[]; box: Box; from?: Pick<Placed, 'bundles'> };

/**
 * The site's own files hang along the yarn that lies around the ball. Around that every other owner has a cord of its own,
 * with its files on the end of it.
 */
export function layout({ marks, box, from }: LayoutInput): Placed {
  const width = Math.max(1, box.w - box.l - box.r);
  const height = Math.max(1, box.h - box.t - box.b);
  const cx = box.l + width / 2;
  const cy = box.t + height / 2;
  const small = Math.min(width, height);
  const unit = Math.max(0.5, Math.min(1.25, small / 620));
  // A page with few requests gets bigger marks, so it is as easy to read and to touch as a busy one.
  const others = marks.reduce((sum, { self }) => sum + (self ? 0 : 1), 0);
  const grain = Math.max(2.8, Math.min(8, 2.8 * Math.sqrt(200 / Math.max(1, others))));
  // Most files are small, and the few heavy ones should be seen at once.
  const heavy = (bytes: number) => 17 * Math.min(1, Math.max(0, bytes) / 1e6) ** 0.62;
  const [r, along] = [new Float32Array(marks.length), new Float32Array(marks.length)];
  /** The order in which the page asked for them can be read along every line. */
  const inOrder = (list: number[]) =>
    list.sort((a, b) => (marks[a] as Mark).start - (marks[b] as Mark).start || a - b);
  marks.forEach(({ bytes, self }, at) => {
    if (!self) r[at] = (grain + heavy(bytes)) * unit;
  });
  const bundles = around(marks, { cx, cy, width, height, small });
  for (const bundle of bundles) Object.assign(bundle, strung(inOrder(bundle.marks), marks, r, unit));

  const [ball, core] = [small * 0.4, small * 0.09];
  const thick = ball * THREAD;
  const own = inOrder(marks.flatMap(({ self }, at) => (self ? [at] : [])));
  // Never so small that the yarn would not fit through.
  const sizes = own.map((at) => thick * 0.74 + heavy((marks[at] as Mark).bytes) * unit);
  const need = sizes.reduce((sum, size) => sum + size * 2, 0);
  const coil = room({ width, height, small }, core, thick, need, bundles.length === 0);
  const { fit, along: places } = string(
    own.map((at) => (marks[at] as Mark).id),
    sizes,
    lengthOf(coil),
  );
  own.forEach((at, i) => {
    along[at] = places[i] as number;
    r[at] = (sizes[i] as number) * fit;
  });

  spread(bundles, { box, coil, unit, cx, cy, width, from });
  return { r, along, core: { x: cx, y: cy, r: core, unit, ball, coil }, bundles };
}

/** Bare cord before the first drop that already curls, so that a single one hangs on a tendril too. */
const LEAD = 64;
/** How the drops of one owner hang on the end of its cord. The first one closes the tip. */
function strung(list: number[], marks: Mark[], r: Float32Array, unit: number) {
  const most = Math.max(...list.map((at) => r[at] as number));
  const mean = list.reduce((sum, at) => sum + (r[at] as number), 0) / list.length;
  const places: number[] = [];
  let at = 0;
  for (const [n, mark] of list.entries()) {
    const wide = r[mark] as number;
    if (n)
      at +=
        (r[list[n - 1] as number] as number) + wide + (1 + 2 * chance((marks[mark] as Mark).id, 7)) * unit;
    places.push(at);
  }
  const curl: Curl = { length: at + LEAD * unit, pitch: most + mean + 3 * unit };
  return {
    places,
    curl,
    reach: span(curl).reach + most,
    side: chance(marks[list[0] as number]?.owner ?? '', 5) < 0.5 ? 1 : -1,
  };
}

type Table = {
  box: Box;
  coil: Coil;
  unit: number;
  cx: number;
  cy: number;
  width: number;
  from: LayoutInput['from'];
};

/** Gives the end of every cord a place of its own: off the yarn, off the others, and with room for its name. */
function spread(bundles: Bundle[], { box, coil, unit, cx, cy, width, from }: Table): void {
  const before = new Map(from?.bundles.map(({ owner, x, y }) => [owner, { x, y }]));
  const nodes = bundles.map((bundle): Node => {
    const { x: tx, y: ty, owner, reach } = bundle;
    const old = before.get(owner) ?? { x: tx, y: ty };
    return { x: old.x, y: old.y, tx, ty, r: reach + 11 * unit, bundle };
  });
  const narrow = width < 520;
  const free = 16 * unit;
  const [left, right, top, bottom] = [box.l, box.w - box.r, box.t, box.h - box.b];
  const clamp = (at: number, low: number, high: number) =>
    low > high ? (low + high) / 2 : Math.max(low, Math.min(high, at));
  simulate(nodes, from ? 60 : 160, (node) => {
    const { reach } = node.bundle;
    const [dx, dy] = [node.x - cx, node.y - cy];
    const far = Math.hypot(dx / (coil.x * 1.04 + free + reach), dy / (coil.y * 1.04 + free + reach)) || 1;
    if (far < 1) [node.x, node.y] = [cx + dx / far, cy + dy / far];
    // A name stands beside its drops where there is room, and over or under them where there is not.
    const words = narrow ? 8 : 24;
    node.x = clamp(node.x, left + reach + words, right - reach - words);
    node.y = clamp(node.y, top + reach + (node.y < cy ? 36 : 6), bottom - reach - (node.y > cy ? 40 : 6));
  });
  for (const { bundle, x, y } of nodes) {
    [bundle.x, bundle.y] = [x, y];
    const onRight = x > cx;
    const free = (onRight ? right - x : x - left) - bundle.reach;
    const beside = !narrow && free > 140 && Math.abs(x - cx) > width * 0.16;
    bundle.label = beside ? (onRight ? 'right' : 'left') : y > cy ? 'under' : 'over';
  }
}

function simulate(nodes: Node[], ticks: number, hold: (node: Node) => void): void {
  forceSimulation(nodes)
    .stop()
    .force('x', forceX<Node>((node) => node.tx).strength(0.12))
    .force('y', forceY<Node>((node) => node.ty).strength(0.12))
    .force('collide', forceCollide<Node>((node) => node.r).iterations(3))
    .force('hold', () => nodes.forEach(hold))
    .tick(ticks);
}

type Room = { cx: number; cy: number; width: number; height: number; small: number };

/** How often the yarn goes round the ball. Its free end then lies near the place where it came down first. */
const TURNS = 2.1;
/** How much of the table the yarn takes. With nobody around it, nearly all of it. It goes round as often as its drops need. */
function room(
  { width, height, small }: Pick<Room, 'width' | 'height' | 'small'>,
  core: number,
  thick: number,
  need: number,
  alone: boolean,
): Coil {
  const least = small * (alone ? 0.39 : 0.295);
  const reach = (side: number) => Math.max(least, Math.min(least * 1.34, side * (alone ? 0.4 : 0.26)));
  const [x, y] = [reach(width), reach(height)];
  const inner = (core * 1.12 + thick * 1.6) / Math.min(x, y);
  const round = 0.78 * TURN * Math.sqrt((x * x + y * y) / 2);
  // A page that loads asks for more and more. What has been laid must not move for that, so only a real crowd gets more turns.
  const most = ((1 - inner) * Math.min(x, y)) / (thick * 2.6);
  const turns = need * 1.5 > round * TURNS && most > TURNS + 1 ? TURNS + 1 : TURNS;
  return { x, y, inner, turns, open: turns };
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
  const dyed = dyes(marks);
  let angle = -Math.PI / 2 - 0.35;
  return order.map(([owner, list]) => {
    const wide = (share(list) / total) * TURN;
    const at = angle + wide / 2;
    angle += wide;
    return {
      owner,
      dye: dyed.get(owner) ?? 0,
      x: cx + Math.cos(at) * reachX * 0.87,
      y: cy + Math.sin(at) * reachY * 0.86,
      reach: 0,
      marks: list,
      places: [],
      curl: { length: 0, pitch: 1 },
      side: 1 as const,
      label: 'under' as const,
    };
  });
}
