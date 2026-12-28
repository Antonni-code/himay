import type { Labels } from './labels.ts';
import { names } from './names.ts';
import type { Scene } from './scene.ts';
import { type Colours, isWhole, type Lens, type Mark, type Phase } from './types.ts';

export type Look = {
  phase: Phase;
  /** Threads that started up to here are out of the ball. */
  time: number;
  /** The moment of the load. Ahead of `time` while threads wait for their turn. */
  now: number;
  lens: Lens;
  /** Marks to bring forward. Null means nothing is singled out. */
  hot: Set<string> | null;
  /** How present the strands of the untouched ball are, from 0 to 1. */
  rest: number;
  /** Seconds, for the dots that travel along red threads. Null when nothing may travel. */
  clock: number | null;
};

const LINES = {
  dim: [0.07, 0.7],
  out: [0.42, 0.9],
  hot: [0.75, 1.1],
} as const;

/**
 * Possible leaks turn red only while someone looks at leaks, or a busy page would be red all over. What is slow is
 * shown in the accent colour, also when the same file leaks.
 */
export const isRed = (mark: Mark, look: Look): boolean =>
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
  const { strands } = scene;
  const marks = scene.marks();
  const whole = isWhole(look.phase);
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
  line(scene.rope.slots, c.yarn, look.hot ? 0.5 : 0.9, Math.max(1.6, scene.thick() * 0.34));
  // The ball lies on the end of its own yarn.
  body(g, scene, c);
  windings(g, scene, c, look);
  if (whole || !scene.placed()) return;

  const groups: Record<keyof typeof LINES, number[]> = { dim: [], out: [], hot: [] };
  marks.forEach((mark, at) => {
    const slot = scene.slotOf(at);
    if (!scene.off(slot) || isRed(mark, look)) return;
    const hot = look.hot?.has(mark.id);
    // The site's own files hang on the one long yarn. A piece of it shows only when it is picked.
    if (!mark.self || hot) groups[look.hot ? (hot ? 'hot' : 'dim') : 'out'].push(slot);
  });
  for (const name of Object.keys(LINES) as (keyof typeof LINES)[]) {
    const [alpha, width] = LINES[name];
    const crowded = name === 'hot' && groups.hot.length > 60;
    line(groups[name], name === 'hot' ? c.acc : c.ink, crowded ? 0.4 : alpha, width);
  }
  ends(g, scene, look, c);
  marks.forEach((mark, at) => {
    if (mark.start <= look.time && isRed(mark, look)) leak(g, scene, look, c, mark, at);
  });
  names(scene, look, c, labels);
}

/** Light from the upper left, so that the flat map shows a ball too, and not a tangle. */
function body(g: CanvasRenderingContext2D, scene: Scene, c: Colours): void {
  const { x, y, r } = scene.core();
  if (r < 1) return;
  const light = g.createRadialGradient(x - r * 0.38, y - r * 0.45, r * 0.1, x, y, r);
  light.addColorStop(0, 'transparent');
  light.addColorStop(1, c.yarn);
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fillStyle = c.bg;
  g.fill();
  g.fillStyle = light;
  g.globalAlpha = 0.34;
  g.fill();
  g.globalAlpha = 1;
}

/** The bands of the ball, as many as are left on it. */
function windings(g: CanvasRenderingContext2D, scene: Scene, c: Colours, look: Look): void {
  const { x, y, r } = scene.core();
  if (r < 1) return;
  const wide = scene.ball.wide();
  const layers = scene.ball.layers();
  // A small ball gets fewer lines, or they run together into a grey disc.
  const all = layers.reduce((sum, layer) => sum + layer.threads, 0);
  const every = Math.max(1, Math.round(all / (r * 0.8)));
  g.beginPath();
  for (const { pole, lean, threads } of layers)
    for (let n = every >> 1; n < threads; n += every) {
      const beside = lean + (n + 0.5 - threads / 2) * wide;
      const [far, off] = [Math.cos(beside) * r, Math.sin(beside) * r];
      const flat = Math.abs(pole[2]);
      // Only the half that lies in front.
      const axis = Math.atan2(pole[1], pole[0]) + (pole[2] < 0 ? -Math.PI / 2 : Math.PI / 2);
      const [cx, cy] = [x + pole[0] * off, y + pole[1] * off];
      g.moveTo(cx + Math.cos(axis) * far, cy + Math.sin(axis) * far);
      g.ellipse(cx, cy, far, far * flat, axis, 0, Math.PI);
    }
  g.strokeStyle = c.yarn;
  g.globalAlpha = 0.3 + 0.2 * look.rest;
  g.lineWidth = 1.1;
  g.stroke();
  g.globalAlpha = 1;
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
    const arrived = mark.end !== null && mark.end <= look.now;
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
