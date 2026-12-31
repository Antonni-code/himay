import type { Ball } from './ball.ts';
import type { Scene } from './gl/painter.ts';
import { createInk } from './ink.ts';
import { lookAt, type View } from './look.ts';
import { pinsOf } from './pins.ts';
import type { Hand, Held } from './push.ts';
import { saying } from './says.ts';
import { createTable, type Sight } from './table.ts';
import { createTail } from './tail.ts';
import { type Box, type Colours, isWhole, linear, type Rgb } from './types.ts';
import { ease, mix } from './vec.ts';

/** Seconds that the name of a company stays on the table while others wait. */
const STAYS = 0.95;
/** How bright a table is over which the glass is milky, with dark letters. While the lamp is on it always is. */
const PALE = 0.3;

export type Moment = {
  sight: Sight;
  box: Box;
  hand: Hand | null;
  held: Held | null;
  colours: Colours;
  /** The name of the site, as far as it may be shown. */
  host: string;
  /** Looks straight down, for drawing without a graphics card. */
  straight: boolean;
  /** The file under the pointer. */
  over: string | null;
  still: boolean;
};

/** Balls, words, light and the place to look from, one moment after the other. The page and films use the same one. */
export function createShow() {
  const [table, ink, tail] = [createTable(), createInk(), createTail()];
  let paper: Rgb | null = null;
  let tone = 0;
  let latest: { ball: Ball; since: number } | null = null;
  let [clock, box] = [0, null as Box | null];
  let view: View | null = null;

  /** Panels come and go, and the table glides to the room that is left. */
  const room = (to: Box, dt: number | null): Box => {
    if (!box || dt === null || box.w !== to.w || box.h !== to.h) return to;
    const much = ease(5.5, dt);
    const next = { ...to };
    for (const side of ['l', 'r', 't', 'b'] as const)
      next[side] = Math.abs(box[side] - to[side]) < 0.4 ? to[side] : mix(box[side], to[side], much);
    return next;
  };

  return {
    table,
    ink,
    tug: tail.tug,
    view: () => view,
    /** Other colours come at once. */
    recolour() {
      paper = null;
      ink.again();
    },
    /** Lets `dt` seconds pass, or shows how it ends when that is null. */
    step(dt: number | null, now: Moment): { scene: Scene; moves: boolean; pale: boolean } {
      const { sight, colours } = now;
      clock += dt ?? 0;
      const last = box;
      box = room(now.box, dt);
      let moves = table.step(dt, sight, now.box, now.hand, now.held) || (last !== null && last.l !== box.l);
      if (last && (last.r !== box.r || last.b !== box.b || last.t !== box.t)) moves = true;
      if (table.begun() > 0 && table.begun() < 1) moves = true;
      view = lookAt(table, box, now.straight);

      const balls = table.balls();
      const begun = table.begun();
      const still = begun === (isWhole(sight.phase) ? 0 : 1) && sight.phase !== 'scanning';
      const calm = still && (now.box.tail === box.tail || JSON.stringify(now.box) === JSON.stringify(box));
      const way = calm && !table.near() ? (now.box.tail ?? null) : null;
      if (tail.step(dt, { way, eye: view.eye, ball: balls[0] as Ball, hand: now.hand })) moves = true;
      const out = balls.filter(({ self, cord, files }) => !self && cord && files);
      const newest = out.reduce<Ball | null>(
        (best, ball) => (best && best.dye > ball.dye ? best : ball),
        null,
      );
      if (!newest || isWhole(sight.phase)) latest = null;
      else if (newest !== latest?.ball && (!latest || clock - latest.since > STAYS))
        latest = { ball: newest, since: clock };
      // Beside the ball there is room for three short lines, above or below it only for two.
      const tall = isWhole(sight.phase) ? view.words[2] / view.words[3] > 1.75 : table.area().tall;
      if (sight.phase !== 'scanning') ink.fit(view.words);
      ink.say(saying({ sight, balls, host: now.host, latest: latest?.ball ?? null, tall }));
      const front = table.open()?.ball;
      // One company: its own dye on the table that suits it.
      const type = front && !front.self ? colours.dyes[front.dye % colours.dyes.length] : colours.type;
      if (ink.step(dt, view.words, { sans: colours.sans, type: type ?? colours.type })) moves = true;

      const to = linear(
        front && !front.self ? (colours.tables[front.dye % colours.tables.length] ?? '') : colours.table,
      );
      const from: Rgb = paper ?? to;
      const much = dt === null ? 1 : ease(5, dt);
      const pale = !colours.dark || to[0] * 0.2126 + to[1] * 0.7152 + to[2] * 0.0722 > PALE;
      tone = mix(tone, pale ? 1 : 0, much);
      paper = [mix(from[0], to[0], much), mix(from[1], to[1], much), mix(from[2], to[2], much)];
      if (Math.abs(paper[0] - to[0]) + Math.abs(paper[1] - to[1]) + Math.abs(paper[2] - to[2]) > 0.002)
        moves = true;

      const leaks = sight.lens === 'leaks';
      const runs =
        !now.still && (leaks || sight.phase === 'scanning') && out.some(({ leak }) => leak === 'confirmed');
      const pins = balls.flatMap((ball) => pinsOf(ball, sight.faced, now.over));
      const scene: Scene = {
        table,
        view,
        ink,
        colours,
        paper,
        tone,
        pins,
        tail: tail.points(),
        faced: sight.faced,
        leaks,
        clock: runs ? clock : null,
      };
      return { scene, moves: moves || runs, pale };
    },
  };
}
export type Show = ReturnType<typeof createShow>;
