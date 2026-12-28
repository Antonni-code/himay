import { plyOf, runners, stateOf } from './cord-look.ts';
import { tonesOf } from './depth.ts';
import { drawBall } from './flat/ball.ts';
import type { Crew } from './flat/crew.ts';
import { drawDrop, ration } from './flat/drops.ts';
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
  /** Who draws the ball. A film has nobody and takes its time: every computer makes the same one. */
  crew: Crew | null = null,
): boolean {
  const { strands, rope } = scene;
  const tones = tonesOf(c);
  const marks = scene.marks();
  const whole = isWhole(look.phase);
  const quiet = look.hot ? 0.45 : 0;
  // Milliseconds for the ball while it moves. Next to a crowd of threads it has to be quick.
  const patience = !crew ? null : whole ? 6 : Math.max(1.5, 4 - marks.length / 100);
  const thick = Math.max(2, scene.thick());
  const { dark } = tones;
  const yarn = { width: thick, alpha: 1 - quiet, flow: scene.flow(), dark };
  /** How thick each cord is. Every drop on it asks for that. */
  const plies = new Map<unknown, number>();
  // Cords come out from under the yarn, so that nobody sees where they begin.
  if (!whole && scene.placed())
    for (const cord of scene.cords.all()) {
      if (!cord.used) continue;
      const { red, sure, hot } = stateOf(cord, marks, look);
      const ply = plyOf(scene, cord);
      plies.set(cord, ply);
      drawYarn(g, strands, cord.slots.slice(0, cord.used), {
        tone: red ? tones.leak : hot ? tones.accent : tones.yarn,
        width: ply * (hot || red ? 1.16 : 1),
        alpha: !look.hot || hot ? 1 : red ? 0.4 : 0.3,
        dash: red && !sure,
        dark,
      });
    }
  drawYarn(g, strands, rope.slots, { ...yarn, tone: tones.yarn });
  if (whole) drawYarn(g, strands, rope.slots, { ...yarn, tone: tones.accent, alpha: look.rest });
  // The ball lies on the end of its own yarn.
  const coarse = drawBall(g, scene, tones, { rest: whole ? look.rest : 0, quiet, patience, crew });
  const placed = scene.placed();
  if (whole || !placed) return coarse;

  drawYarn(g, strands, scene.links.slots(), { tone: tones.accent, width: Math.max(2, thick * 0.24), dark });
  marks.forEach((mark, at) => {
    const slot = scene.slotOf(at);
    // The site's own files hang on the one long yarn. A piece of it shows only when there is something to say about it.
    if (!mark.self || !scene.off(slot)) return;
    const hot = look.hot?.has(mark.id);
    const red = isRed(mark, look);
    if (!hot && !red) return;
    scene.piece(at);
    const alpha = !look.hot || hot ? 1 : 0.35;
    const dash = red && mark.leak === 'possible';
    drawYarn(g, strands, [slot], { tone: red ? tones.leak : tones.accent, width: thick, alpha, dash, dark });
  });
  const scale = g.getTransform().a;
  ration(crew ? 1 : Number.POSITIVE_INFINITY);
  marks.forEach((mark, at) => {
    const slot = scene.slotOf(at);
    if (mark.start > look.time || !scene.off(slot)) return;
    const hot = look.hot?.has(mark.id);
    const leaks = isRed(mark, look);
    const [x, y] = strands.end(slot);
    g.globalAlpha = !look.hot || hot ? 1 : leaks ? 0.45 : 0.4;
    const arrived = mark.end !== null && mark.end <= look.now;
    const cord = mark.self ? null : scene.cords.of(mark.owner);
    drawDrop(
      g,
      {
        x,
        y,
        r: (placed.r[at] as number) * scene.swollen(slot) * (1 + 0.16 * scene.lit(x, y)),
        full: placed.r[at] as number,
        tone: leaks ? tones.leak : hot ? tones.accent : null,
        kind: !arrived ? 'loading' : mark.members.length > 1 ? 'group' : 'full',
        yarn: {
          tone: tones.yarn,
          width: plies.get(cord) ?? thick,
          way: strands.heading(slot),
          ends: scene.where(slot) - (cord?.front ?? 0) < 3,
        },
      },
      tones,
      scale,
    );
    g.globalAlpha = 1;
  });
  for (const { at, r } of runners(scene, look)) {
    g.beginPath();
    g.arc(at[0], at[1], r, 0, Math.PI * 2);
    g.fillStyle = c.leak;
    g.fill();
  }
  names(scene, look, c, labels);
  return coarse;
}
