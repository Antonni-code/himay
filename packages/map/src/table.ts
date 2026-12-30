import { type Ball, createBall, deal, fullOf, weigh } from './ball.ts';
import { drift } from './cord.ts';
import { asker, grow, start, tie } from './grow.ts';
import { type Area, areaOf, closeUp, homeFor } from './homes.ts';
import { lift } from './lift.ts';
import { type Front, pullsOf, stonesOf } from './pulls.ts';
import { type Hand, type Held, push } from './push.ts';
import { settle } from './settle.ts';
import { type Box, isWhole, type Lens, type Mark, type Phase } from './types.ts';
import { clamp, ease, mix, soft, turn, type V3 } from './vec.ts';
import { BIG, readyFor } from './wind.ts';

/** What somebody looks at right now. */
export type Sight = {
  phase: Phase;
  /** The moment of the load up to which files are out. */
  time: number;
  lens: Lens;
  hot: Set<string> | null;
  /** The company that is looked at closely, and the file that has to be seen. */
  open: string | null;
  faced: string | null;
  /** The ball under the pointer, or the one that has the keyboard. */
  over: string | null;
  pressed: boolean;
};

/** Seconds that the ball turns by itself after somebody has arrived. */
const IDLE = 7;
/** Movement for each picture that nobody can see, or hardly. */
const [ROLLS, CRAWLS, DRIFTS] = [0.0015, 0.004, 0.004];

/** All balls and the yarn between them: who is out, how large, and where everything lies. */
export function createTable() {
  let balls: Ball[] = [createBall('', true)];
  let area: Area = { w: 74, h: 46, tall: false };
  /** What `area` is on its way to be. */
  let goal = area;
  let open: { ball: Ball; x: number; y: number } | null = null;
  let [begun, near, around, idle, awake] = [0, 0, 0, 0, 1];
  /** Seconds since a ball has moved so that one could see it. */
  let quiet = 0;
  let roll: V3 = [0, 0, 0];
  let [wished, turned] = ['', '-'];
  const site = () => balls[0] as Ball;
  const parent = (ball: Ball) => balls.find(({ owner, cord }) => cord && owner === ball.from) ?? site();
  const stir = () => {
    awake = 0.5;
    quiet = 0;
  };

  const front = (): Front | null => open && { ...open, seen: closeUp(open.ball, open, area) };
  /** What asks for a turn of a ball. A hand that turns it itself is not argued with. */
  const wish = ({ faced, hot }: Sight) => `${open?.ball.owner}|${faced}|${hot?.size}`;

  const look = (sight: Sight, dt: number | null) => {
    const next = sight.open === null ? null : (balls.find(({ owner }) => owner === sight.open) ?? null);
    const there = next && (next.cord || next.self) && !isWhole(sight.phase) ? next : null;
    if (there !== (open?.ball ?? null)) {
      open = there && { ball: there, x: there.x, y: there.y };
      stir();
    }
    const to = open ? 1 : 0;
    near = dt === null ? to : mix(near, to, ease(4.5, dt));
    if (Math.abs(near - to) < 0.0005) near = to;
    return near !== to;
  };

  return {
    balls: () => balls,
    area: () => area,
    /** Words are set for the room there will be, not for the one that is still changing. */
    room: () => ({ ...goal, seen: open && closeUp(open.ball, open, goal) }),
    open: front,
    /** From 0 to 1: how far the first picture has turned into the table, and how close one ball is looked at. */
    begun: () => soft(0, 1.5, begun),
    near: () => near,
    stir,
    set(marks: Mark[]) {
      balls = deal(balls, marks);
      stir();
    },
    /** A hand rolls the ball that lies in front of somebody. */
    roll(x: number, y: number) {
      roll = [clamp(roll[0] - y, -6, 6), clamp(roll[1] + x, -6, 6), 0];
      turned = wished;
      stir();
    },
    /** Lets `dt` seconds pass, or puts everything where it belongs when that is null. Says if anything moved. */
    step(dt: number | null, sight: Sight, box: Box, hand: Hand | null, held: Held | null): boolean {
      const { phase, time, lens } = sight;
      const whole = isWhole(phase);
      goal = areaOf(box, balls, area.tall);
      if (goal.tall !== area.tall) {
        area = goal;
        const homes: Ball[] = [];
        for (const ball of balls.slice(1))
          homes.push(Object.assign(ball, { home: homeFor(ball, homes, area) }));
      }
      const much = dt === null || whole ? 1 : ease(3, dt);
      const grows = Math.abs(area.w - goal.w) + Math.abs(area.h - goal.h) > 0.05;
      area = grows ? { ...area, w: mix(area.w, goal.w, much), h: mix(area.h, goal.h, much) } : goal;
      const from = begun;
      begun = dt === null ? (whole ? 0 : 1.5) : clamp(begun + (whole ? -1.6 : 1) * dt, 0, 1.5);
      if (grows || begun !== from) stir();

      let moves = false;
      let [out, all] = [0, 0];
      for (const ball of balls) {
        weigh(ball, whole ? Number.NEGATIVE_INFINITY : time);
        if (ball.self) continue;
        if (ball.marks.length) all++;
        if (ball.files) out++;
        if (ball.files && !ball.cord) start(ball, balls, area);
        const by = lens === 'calls' && !whole ? asker(ball, balls) : null;
        if (by !== ball.from) {
          Object.assign(ball, { from: by, root: { ...ball.root, fixed: false } });
          stir();
        }
        if (ball.cord && grow(ball, ball.files ? fullOf(ball) : 1, dt)) moves = true;
      }
      const share = phase === 'scanning' ? 1 - 0.8 ** out : out / Math.max(1, all);
      const left = out ? mix(BIG, fullOf(site()), share) : BIG;
      if (grow(site(), phase === 'scanning' ? readyFor(out, left) : left, dt)) moves = true;
      if (look(sight, dt)) moves = true;
      if (moves) stir();

      const main = whole ? site() : open?.ball;
      if (dt === null) {
        settle({ balls, area, sight, whole, front: front(), around }, open, parent);
        awake = 0;
      } else {
        around += dt * 0.85;
        if (phase === 'scanning' && !out) stir();
        if (whole && idle < IDLE) {
          idle += dt;
          site().axes = turn(site().axes, [0.15, 0.3, 1], dt * 0.22 * soft(IDLE, IDLE - 2.5, idle));
          moves = true;
        }
        const speed = Math.hypot(...roll);
        if (main && speed > 0.01) {
          main.axes = turn(main.axes, roll, speed * dt);
          moves = true;
        }
        const left = Math.exp(-dt * 3.2);
        roll = [roll[0] * left, roll[1] * left, 0];
        if (held || (hand && Math.hypot(hand.vx, hand.vy) > 1 && !whole)) stir();
        if (awake > 0) {
          awake -= dt;
          moves = true;
          const { w, h } = area;
          const pulls = pullsOf({ balls, area, sight, whole, front: front(), around });
          const far = push(balls, pulls, { hand: whole ? null : hand, held, w, h }, dt);
          quiet = far > CRAWLS ? 0 : quiet + dt;
          if (far > ROLLS && quiet < 2.2) awake = Math.max(awake, 0.25);
          // What is caught between two others would tremble for ever.
          const give = 1 - soft(0.4, 2.2, quiet);
          const loose = balls.filter(({ cord }) => cord);
          const rounds = loose.length > 24 ? 4 : 9;
          const now = front();
          const stones = now ? stonesOf(now) : [];
          for (const ball of loose) {
            const root = parent(ball);
            tie(ball, root, dt);
            const ends = { from: ball.root, to: ball, balls: loose, skip: [ball, root], stones };
            const moved = drift(ball, ends, whole ? null : hand, dt, rounds, give);
            if (moved > DRIFTS) awake = Math.max(awake, 0.25);
            // Back in the ball it came from.
            if (!ball.files && Math.hypot(ball.x - site().x, ball.y - site().y) < site().r * 0.55)
              ball.cord = null;
          }
        }
      }
      balls = balls.filter(({ self, marks, cord }) => self || marks.length || cord);
      wished = wish(sight);
      const turns = wished !== turned && !held;
      return (
        lift(balls, { sight, open: open?.ball ?? null, main, held: held?.ball ?? null, turns }, dt) || moves
      );
    },
    parent,
  };
}
export type Table = ReturnType<typeof createTable>;
