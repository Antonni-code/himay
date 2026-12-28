import { tonesOf } from './depth.ts';
import { drawBall } from './flat/ball.ts';
import { drawDrop } from './flat/drops.ts';
import { drawYarn } from './flat/yarn.ts';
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

/**
 * Possible leaks turn red only while someone looks at leaks, or a busy page would be red all over. What is slow is
 * shown in the accent colour, also when the same file leaks.
 */
export const isRed = (mark: Mark, look: Look): boolean =>
  look.lens === 'slow' && look.hot?.has(mark.id)
    ? false
    : mark.leak === 'confirmed' || (mark.leak !== null && look.lens === 'leaks');

/** Everything on one canvas, for browsers that cannot draw in space. True while it still has to get finer. */
export function draw(
  g: CanvasRenderingContext2D,
  scene: Scene,
  look: Look,
  c: Colours,
  labels: Labels,
  /** A film takes its time: every computer makes the same one. */
  filmed = false,
): boolean {
  const { strands, rope } = scene;
  const tones = tonesOf(c);
  const marks = scene.marks();
  const whole = isWhole(look.phase);
  const quiet = look.hot ? 0.45 : 0;
  // Milliseconds for the ball while it moves. Next to a crowd of threads it has to be quick.
  const patience = filmed ? null : whole ? 6 : Math.max(1.5, 4 - marks.length / 100);
  const thick = Math.max(2, scene.thick());
  const yarn = { width: thick, alpha: 1 - quiet, flow: scene.flow() };
  drawYarn(g, strands, rope.slots, { ...yarn, tone: tones.yarn });
  if (whole) drawYarn(g, strands, rope.slots, { ...yarn, tone: tones.accent, alpha: look.rest });
  // The ball lies on the end of its own yarn.
  const coarse = drawBall(g, scene, tones, { rest: whole ? look.rest : 0, quiet, patience });
  const placed = scene.placed();
  if (whole || !placed) return coarse;

  const fine = Math.max(
    1.4,
    Math.min(thick * 0.6, 4.4 * placed.core.unit * Math.min(1, Math.sqrt(90 / marks.length))),
  );
  const [back, front, red]: [number[], number[], [number, Mark][]] = [[], [], []];
  marks.forEach((mark, at) => {
    const slot = scene.slotOf(at);
    if (!scene.off(slot)) return;
    if (isRed(mark, look)) red.push([slot, mark]);
    else if (look.hot?.has(mark.id)) front.push(slot);
    // The site's own files hang on the one long yarn. A piece of it shows only when it is picked.
    else if (!mark.self) back.push(slot);
  });
  drawYarn(g, strands, back, { tone: tones.yarn, width: fine, alpha: look.hot ? 0.3 : 1 });
  drawYarn(g, strands, front, { tone: tones.accent, width: fine * 1.25 });
  for (const [slot, mark] of red) {
    const forward = !look.hot || look.hot.has(mark.id);
    const width = mark.self ? thick : fine * 1.3;
    const dash = mark.leak === 'possible';
    drawYarn(g, strands, [slot], { tone: tones.leak, width, alpha: forward ? 1 : 0.35, dash });
    if (look.clock === null || !forward || mark.self || dash) continue;
    const [x, y] = strands.along(slot, (look.clock * 0.45 + slot * 0.31) % 1);
    g.beginPath();
    g.arc(x, y, width * 0.9, 0, Math.PI * 2);
    g.fillStyle = c.leak;
    g.fill();
  }
  const scale = g.getTransform().a;
  marks.forEach((mark, at) => {
    const slot = scene.slotOf(at);
    if (mark.start > look.time || !scene.off(slot)) return;
    const hot = look.hot?.has(mark.id);
    const leaks = isRed(mark, look);
    const [x, y] = strands.end(slot);
    g.globalAlpha = !look.hot || hot ? 1 : leaks ? 0.45 : 0.4;
    const arrived = mark.end !== null && mark.end <= look.now;
    drawDrop(
      g,
      {
        x,
        y,
        r: (placed.r[at] as number) * scene.swollen(slot),
        tone: leaks ? tones.leak : hot ? tones.accent : null,
        kind: !arrived ? 'loading' : mark.members.length > 1 ? 'group' : 'full',
      },
      tones.dark,
      scale,
    );
    g.globalAlpha = 1;
  });
  names(scene, look, c, labels);
  return coarse;
}
