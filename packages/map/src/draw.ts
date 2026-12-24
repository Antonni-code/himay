import type { Labels } from './labels.ts';
import { RESTING, type Scene } from './scene.ts';
import { type Colours, isWhole, type Lens, type Mark, type Phase } from './types.ts';
import { size } from './words.ts';

export type Look = {
  phase: Phase;
  time: number;
  lens: Lens;
  /** Marks to bring forward. Null means nothing is singled out. */
  hot: Set<string> | null;
  /** How visible the strands of the untouched ball are, from 0 to 1. */
  rest: number;
  /** Seconds, for the dots that travel along red threads. Null when nothing may travel. */
  clock: number | null;
};

const LINES = {
  inside: [0.16, 0.7],
  dim: [0.07, 0.7],
  self: [0.2, 0.75],
  out: [0.42, 0.9],
  hot: [0.75, 1.1],
} as const;

/**
 * Possible leaks turn red only while someone looks at leaks, or a busy page would be red all over. What is slow is
 * shown in the accent colour, also when the same file leaks.
 */
const isRed = (mark: Mark, look: Look): boolean =>
  look.lens === 'slow' && look.hot?.has(mark.id)
    ? false
    : mark.leak === 'confirmed' || (mark.leak !== null && look.lens === 'leaks');

export function draw(
  g: CanvasRenderingContext2D,
  scene: Scene,
  look: Look,
  c: Colours,
  labels: Labels,
): void {
  const { strands, resting } = scene;
  const marks = scene.marks();
  const whole = isWhole(look.phase);
  // Hundreds of strands in a small ball would run together into a grey disc, so they get finer.
  const fine = Math.max(0.3, Math.min(1, (scene.core().r * 1.4) / Math.max(1, marks.length)));
  const line = (slots: number[], colour: string, alpha: number, width: number) => {
    if (!slots.length || alpha < 0.01) return;
    g.beginPath();
    for (const slot of slots) strands.trace(g, slot);
    g.strokeStyle = colour;
    g.globalAlpha = alpha;
    g.lineWidth = width;
    g.stroke();
    g.globalAlpha = 1;
  };
  // The ball grows paler as it is used up.
  const left = whole ? 1 : resting.length / RESTING;
  line(resting, c.ink, (0.16 + 0.18 * left) * look.rest, 0.7 + 0.2 * left);
  if (whole || !scene.placed()) return;

  const groups: Record<keyof typeof LINES, number[]> = { inside: [], dim: [], self: [], out: [], hot: [] };
  marks.forEach((mark, at) => {
    const seen = mark.start <= look.time;
    if (seen && isRed(mark, look)) return;
    const group = !seen
      ? 'inside'
      : look.hot
        ? look.hot.has(mark.id)
          ? 'hot'
          : 'dim'
        : mark.self
          ? 'self'
          : 'out';
    groups[group].push(scene.slotOf(at));
  });
  for (const name of Object.keys(LINES) as (keyof typeof LINES)[]) {
    const [alpha, width] = LINES[name];
    const crowded = name === 'hot' && groups.hot.length > 60;
    const thin = name === 'out' || name === 'hot' ? 1 : fine;
    line(groups[name], name === 'hot' ? c.acc : c.ink, crowded ? 0.4 : alpha, width * thin);
  }
  ends(g, scene, look, c);
  marks.forEach((mark, at) => {
    if (mark.start <= look.time && isRed(mark, look)) leak(g, scene, look, c, mark, at);
  });
  owners(scene, look, c, labels);
}

/** An empty mark is still loading, a filled one has arrived. */
function ends(g: CanvasRenderingContext2D, scene: Scene, look: Look, c: Colours): void {
  const radius = scene.placed()?.r as Float32Array;
  scene.marks().forEach((mark, at) => {
    if (mark.start > look.time) return;
    const hot = look.hot?.has(mark.id);
    const red = isRed(mark, look);
    const colour = red ? c.leak : hot ? c.acc : c.ink;
    const [x, y] = scene.strands.end(scene.slotOf(at));
    g.globalAlpha = !look.hot || hot ? 1 : red ? 0.35 : 0.16;
    g.beginPath();
    g.arc(x, y, radius[at] as number, 0, Math.PI * 2);
    const arrived = mark.end !== null && mark.end <= look.time;
    g.fillStyle = arrived ? colour : c.bg;
    g.fill();
    if (arrived) {
      // Small requests drawn together are a ring, so they do not pass for one heavy file.
      if (mark.members.length === 1) return;
      g.beginPath();
      g.arc(x, y, (radius[at] as number) * 0.62, 0, Math.PI * 2);
      g.strokeStyle = c.bg;
      g.lineWidth = Math.max(1.5, (radius[at] as number) * 0.16);
      g.stroke();
      return;
    }
    g.strokeStyle = colour;
    g.lineWidth = 1.2;
    g.stroke();
  });
  g.globalAlpha = 1;
}

/** Solid when the recording proves it, dashed when it is only possible. */
function leak(
  g: CanvasRenderingContext2D,
  scene: Scene,
  look: Look,
  c: Colours,
  mark: Mark,
  at: number,
): void {
  const slot = scene.slotOf(at);
  const forward = !look.hot || look.hot.has(mark.id);
  g.beginPath();
  scene.strands.trace(g, slot);
  g.strokeStyle = c.leak;
  g.lineWidth = look.lens === 'leaks' ? 2.6 : 1.9;
  g.setLineDash(mark.leak === 'possible' ? [5, 5] : []);
  g.globalAlpha = forward ? 1 : 0.35;
  g.stroke();
  g.setLineDash([]);
  if (look.clock !== null && forward && !mark.self && mark.leak === 'confirmed') {
    const [x, y] = scene.strands.along(slot, (look.clock * 0.45 + at * 0.31) % 1);
    g.beginPath();
    g.arc(x, y, 3.6, 0, Math.PI * 2);
    g.fillStyle = c.leak;
    g.fill();
  }
  g.globalAlpha = 1;
}

function owners(scene: Scene, look: Look, c: Colours, labels: Labels): void {
  const marks = scene.marks();
  const placed = scene.placed();
  if (!placed) return;
  // The owners with most to say get their name first; the rest only where there is room.
  const told = placed.bundles
    .map((bundle) => {
      const seen = bundle.marks.map((at) => marks[at] as Mark).filter((mark) => mark.start <= look.time);
      const bytes = seen.reduce((sum, mark) => sum + mark.bytes, 0);
      const count = seen.reduce((sum, mark) => sum + mark.members.length, 0);
      return { bundle, seen, bytes, count, bad: seen.some((mark) => mark.leak === 'confirmed') };
    })
    .filter(({ seen }) => seen.length)
    .sort((a, b) => Number(b.bad) - Number(a.bad) || b.count - a.count);
  const most = placed.core.unit < 0.72 ? 6 : 24;
  for (const { bundle } of told) labels.avoid(bundle.edges);
  for (const { bundle, seen, bytes, count, bad } of told.slice(0, most)) {
    const { x, y, align } = bundle.label;
    const faded = look.hot && !seen.some((mark) => look.hot?.has(mark.id));
    const name = bundle.owner.length > 26 ? `${bundle.owner.slice(0, 25)}…` : bundle.owner;
    labels.write(name, `${count} · ${size(bytes)}`, x, y, align, bad ? c.leak : c.ink, faded ? 0.35 : 1);
  }
}
