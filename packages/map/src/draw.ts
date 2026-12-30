import { plyFor, plyOf, runners, stateOf } from './cord-look.ts';
import { tonesOf } from './depth.ts';
import { yarnOf } from './dye.ts';
import { drawBall } from './flat/ball.ts';
import type { Crew } from './flat/crew.ts';
import { drawDrop, ration } from './flat/drops.ts';
import { drawYarn } from './flat/yarn.ts';
import type { Rgb } from './gl/frame.ts';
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
  /** The owner whose name stands on the sheet over a drop right now. */
  told?: string | null;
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
  const placed = scene.placed();
  // Milliseconds for the ball while it moves. Next to a crowd of threads it has to be quick.
  const patience = !crew ? null : whole ? 6 : Math.max(1.5, 4 - marks.length / 100);
  const thick = Math.max(2, scene.thick());
  const { dark } = tones;
  const yarn = { tone: tones.yarn, width: thick, flow: scene.flow(), dark };
  if (whole || !placed) {
    drawYarn(g, strands, rope.slots, yarn);
    return drawBall(g, scene, tones, { patience, crew });
  }
  /** Red all through, or in one of its plies. */
  const dyed = (tone: Rgb, ply: 0 | 1 | 2) =>
    ply === 2 ? { tone: tones.leak } : { tone, ply: ply ? tones.leak : null };
  /** How thick each cord is, and its colour. Every drop on it asks for that. */
  const plies = new Map<unknown, { width: number; tone: Rgb }>();
  // Cords come out of the ball and lie under the long yarn.
  for (const cord of scene.cords.all()) {
    if (!cord.used) continue;
    const { red, sure, hot } = stateOf(cord, marks, look);
    const width = plyOf(scene, cord);
    const tone = tones.yarns[yarnOf(cord.bundle.dye)] as Rgb;
    plies.set(cord, { width, tone });
    const alpha = !look.hot || hot ? 1 : red ? 0.6 : 0.4;
    drawYarn(g, strands, cord.slots.slice(0, cord.used), {
      ...dyed(tone, plyFor(red, sure)),
      ...{ width, alpha, dark },
    });
  }
  drawYarn(g, strands, rope.slots, yarn);
  marks.forEach((mark, at) => {
    const slot = scene.slotOf(at);
    // The site's own files hang on the one long yarn. What carries something out is dyed there.
    if (!mark.self || !scene.off(slot) || !isRed(mark, look)) return;
    scene.piece(at);
    drawYarn(g, strands, [slot], {
      ...{ ...yarn, bare: true, alpha: !look.hot || look.hot.has(mark.id) ? 1 : 0.5 },
      ...dyed(tones.yarn, plyFor(true, mark.leak === 'confirmed')),
    });
  });
  const scale = g.getTransform().a;
  ration(crew ? 1 : Number.POSITIVE_INFINITY);
  const core = scene.core();
  /** Drops under the ball are still coming out of it, the others lie on everything. */
  const drops = (under: boolean) =>
    marks.forEach((mark, at) => {
      const slot = scene.slotOf(at);
      if (mark.start > look.time || !scene.off(slot)) return;
      const [x, y, z] = strands.end(slot);
      const full = placed.r[at] as number;
      const below = z < core.z && Math.hypot(x - core.x, y - core.y) < core.r + full;
      if (below !== under) return;
      const hot = look.hot?.has(mark.id);
      const leaks = isRed(mark, look);
      g.globalAlpha = !look.hot || hot ? 1 : leaks ? 0.6 : 0.4;
      const arrived = mark.end !== null && mark.end <= look.now;
      const cord = mark.self ? null : scene.cords.of(mark.owner);
      drawDrop(
        g,
        {
          ...{ x, y, full },
          r: full * scene.swollen(slot) * (1 + 0.16 * scene.lit(x, y)),
          tone: leaks ? tones.leak : hot ? tones.accent : null,
          kind: !arrived ? 'loading' : mark.members.length > 1 ? 'group' : 'full',
          yarn: {
            ...(plies.get(cord) ?? yarn),
            way: strands.heading(slot),
            ends: scene.where(slot) - (cord?.front ?? 0) < 3,
          },
        },
        tones,
        scale,
      );
      g.globalAlpha = 1;
    });
  drops(true);
  const coarse = drawBall(g, scene, tones, { patience, crew });
  drawYarn(g, strands, scene.links.slots(), { tone: tones.accent, width: Math.max(2, thick * 0.24), dark });
  drops(false);
  for (const { at, r } of runners(scene, look)) {
    g.beginPath();
    g.arc(at[0], at[1], r, 0, Math.PI * 2);
    g.fillStyle = c.leak;
    g.fill();
  }
  names(scene, look, c, labels);
  return coarse;
}
