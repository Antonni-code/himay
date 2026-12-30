import type { Ball } from '../ball.ts';
import type { Picture, Wanted } from './ball.ts';
import { type Paper, paper } from './paper.ts';
import { square, weave } from './weave.ts';

/** Milliseconds that the ball may take once it lies still: only one picture is drawn then. */
const STILL = 120;
/** Pictures to wait for that. It may only have stopped for a moment. */
const WAIT = 8;
/** With less time than this it is drawn for every other picture only. */
const HURRY = 2.5;
/** Pixels of its radius in a film, which must come out the same on every computer. */
const FILMED = 320;
type Kept = {
  paper: Paper;
  image: ImageData | null;
  key: string;
  same: number;
  skipped: boolean;
  r: number;
  dear: number;
};
const kept = new WeakMap<Ball, Kept>();

/**
 * The ball, drawn between everything else a page does. While it turns it is only as fine as this computer can draw in
 * `patience` milliseconds. Once it lies still it gets as fine as the screen. A film has no such limit: null.
 */
export function alone(ball: Ball, { key, finest, look }: Wanted, patience: number | null): Picture {
  const old = kept.get(ball) ?? {
    paper: paper(1, 1),
    image: null,
    key: '',
    same: 0,
    skipped: false,
    r: 0,
    dear: 1e-4,
  };
  // In steps, so that the picture can keep its memory while the time it takes goes up and down a little.
  const within = (time: number) => Math.max(24, Math.floor(Math.sqrt(time / old.dear / 4) / 12) * 12);
  const skips = patience !== null && patience < HURRY && old.r > 0 && old.same === 0 && !old.skipped;
  const same = skips || key !== old.key ? 0 : old.same + 1;
  const most = patience === null ? FILMED : within(same >= WAIT ? STILL : patience);
  const goal = Math.ceil(Math.min(finest, most));
  // A picture that is fine enough stays.
  const draws = !skips && (!same || goal > old.r * 1.15);
  if (draws) {
    const side = square(goal, look.ball.wide);
    const [canvas, g] = old.paper;
    const began = performance.now();
    if (canvas.width !== side || !old.image) {
      canvas.width = canvas.height = side;
      old.image = new ImageData(side, side);
    }
    weave(old.image.data, side, goal, look);
    g.putImageData(old.image, 0, 0);
    const dear = (performance.now() - began) / (goal * goal * 4);
    // One picture that took long may have been an accident of the moment, but the next one had better be quick. At rest
    // there is time to measure: then the last picture counts.
    const learned = same ? dear : Math.max(dear, old.dear + (dear - old.dear) * 0.1);
    kept.set(ball, { ...old, key, r: goal, dear: learned });
  }
  const now = kept.get(ball) ?? old;
  now.same = same;
  now.skipped = skips;
  return {
    canvas: now.paper[0],
    r: now.r,
    side: now.paper[0].width,
    coarse: patience !== null && now.r < finest && (same < WAIT || draws),
  };
}
