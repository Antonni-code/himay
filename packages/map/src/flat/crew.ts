import type { Picture, Wanted } from './ball.ts';
import type { Weave } from './bands.ts';
import { type Paper, paper } from './paper.ts';
import { square, weave } from './weave.ts';

/** Some rows of a picture of the ball, for one helper. `job` says for which picture. */
export type Piece = { job: number; side: number; r: number; look: Weave; from: number; to: number };
/** `took` is how many milliseconds a helper needed for them. */
export type Done = Omit<Piece, 'r' | 'look'> & { data: Uint8ClampedArray<ArrayBuffer>; took: number };

/**
 * Milliseconds that a picture may take while the ball moves, at least and at most. Yarn that blurs looks worse than a ball
 * that turns 30 times a second. With a lot of yarn around it the rest of the page needs the cores.
 */
const PATIENCE = [12, 26] as const;
/** Pictures of the page after which a ball that did not move counts as still. */
const WAIT = 3;
/** Pieces for each helper. Not every core is as fast as the others, and a picture nobody needs any more ends sooner. */
const EACH = 3;

/** What a helper does with a piece. */
export function work({ job, side, r, look, from, to }: Piece): Done {
  const began = performance.now();
  const data = new Uint8ClampedArray(side * (to - from) * 4);
  weave(data, side, r, look, from, to);
  return { job, side, from, to, data, took: performance.now() - began };
}

/** Rows at which to cut a ball so that every piece has as much of it. */
export function cuts(side: number, r: number, many: number): number[] {
  const share = (row: number) => {
    const y = Math.max(-1, Math.min(1, (row - side / 2) / r));
    return 0.5 + (y * Math.sqrt(1 - y * y) + Math.asin(y)) / Math.PI;
  };
  const rows = [0];
  for (let row = 1; row < side; row++) if (share(row) >= rows.length / many) rows.push(row);
  return [...rows.slice(0, many), side];
}

type Job = { id: number; key: string; r: number; took: number; left: number; begun: boolean; still: boolean };

/** Brave names fewer cores than there are, so that nobody is known by them. Most computers have as many as this. */
const cores = () => ('brave' in navigator ? 8 : navigator.hardwareConcurrency || 4);
/** A core for the page itself and one for the browser. */
const helping = () => Math.max(2, Math.min(6, cores() - 2));

/**
 * Helpers that draw the ball in threads of their own, a few rows each. So it is sharp while it moves, and the page has its
 * hands free. What they show is one picture late, which nobody sees. They start when the first picture is asked for.
 */
export function createCrew(start?: () => Worker) {
  const many = helping();
  let helpers: Worker[] = [];
  let idle: Worker[] = [];
  let queue: Piece[] = [];
  let job: Job | null = null;
  let front: Paper | null = null;
  let back: Paper | null = null;
  let shown = { key: '', r: 0, side: 0 };
  let [asked, same, broken, id] = ['', 0, !start, 0];
  /** Milliseconds for each pixel of a square around the ball, with everybody helping. */
  let dear = 2e-5;
  /** The radius of a ball that moves, in pixels. */
  let moving = 0;

  const stop = () => {
    for (const helper of helpers) helper.terminate();
    [helpers, idle, queue, job] = [[], [], [], null];
    [front, back, shown] = [null, null, { key: '', r: 0, side: 0 }];
  };
  const hand = () => {
    while (idle.length && queue.length) idle.pop()?.postMessage(queue.shift());
  };
  const take = ({ job: of, side, from, to, data, took }: Done) => {
    if (!job || of !== job.id) return;
    // It keeps its size while the ball gets smaller. Another one for every picture would take longer than the ball.
    const has = back?.[0].width ?? 0;
    if (!back || has < side || has > side * 2) back = paper(Math.ceil(side * 1.1), Math.ceil(side * 1.1));
    // What is left of a larger ball would shine through at the edge.
    if (!job.begun) back[1].clearRect(0, 0, back[0].width, back[0].height);
    job.begun = true;
    back[1].putImageData(new ImageData(data, side, to - from), 0, from);
    job.took += took;
    if (--job.left) return;
    dear += (job.took / many / side ** 2 - dear) * 0.3;
    [front, back] = [back, front];
    shown = { key: job.key, r: job.r, side };
    job = null;
  };
  const call = () => {
    for (let n = 0; n < many; n++) {
      const helper = (start as () => Worker)();
      helpers.push(helper);
      idle.push(helper);
      helper.onerror = () => {
        broken = true;
        stop();
      };
      helper.onmessage = ({ data }: MessageEvent<Done>) => {
        idle.push(helper);
        take(data);
        hand();
      };
    }
  };

  return {
    /** Sends everybody home, until the next picture is asked for. */
    stop,
    /** False while the first picture is still to come. */
    ready: () => broken || front !== null,
    /** The newest picture there is, and asks for the next one. Null while there is none. */
    picture({ key, finest, look }: Wanted, spare: number = PATIENCE[1]): Picture | null {
      if (broken) return null;
      if (!helpers.length) call();
      same = key === asked ? same + 1 : 0;
      asked = key;
      const still = same >= WAIT;
      const patience = Math.max(PATIENCE[0], Math.min(PATIENCE[1], spare));
      const within = Math.max(48, Math.sqrt(patience / dear) / 2);
      // Not a little finer in one picture and a little coarser in the next: that would flicker.
      if (within < moving * 0.92 || within > moving * 1.2) moving = within;
      const r = Math.ceil(still ? finest : Math.min(finest, moving));
      const enough = shown.key === key && shown.r >= r / 1.1;
      // A fine picture of a ball that has moved on is of no use any more.
      if (!enough && (!job || (job.still && job.key !== key))) {
        const side = square(r, look.ball.wide);
        const rows = cuts(side, r, many * EACH);
        id++;
        queue = rows.slice(1).map((to, n) => ({ job: id, side, r, look, from: rows[n] as number, to }));
        job = { id, key, r, took: 0, left: queue.length, begun: false, still };
        hand();
      }
      const coarse = shown.key !== key || shown.r < Math.ceil(finest) / 1.1;
      return front && { canvas: front[0], r: shown.r, side: shown.side, coarse };
    },
  };
}

export type Crew = ReturnType<typeof createCrew>;
