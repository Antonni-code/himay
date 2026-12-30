import { expect, it } from 'vitest';
import { BANDS, createBall } from '../src/ball.ts';
import { DYES, dyes, yarnOf, yarns } from '../src/dye.ts';

const file = (owner: string, start: number, self = false) => ({ owner, start, self });

it('gives every service its own colour, in the order in which they were asked first', () => {
  const list = [file('This site', 0, true), file('Fonts', 40), file('Maps', 20), file('Fonts', 10)];
  expect([...dyes(list)]).toEqual([
    ['Fonts', 0],
    ['Maps', 1],
  ]);
});

it('spins every dye together with raw wool before a colour comes back', () => {
  const all = yarns(
    [0.8, 0.8, 0.8],
    Array.from({ length: DYES }, (_, n) => [n / DYES, 0, 0]),
  );
  const seen = Array.from({ length: DYES * 2 }, (_, dye) => String(all[yarnOf(dye)]));
  expect(new Set(seen).size).toBe(DYES * 2);
  expect(seen).not.toContain(String(all[0]));
  expect(yarnOf(DYES * 2)).toBe(yarnOf(0));
});

it('winds the ball of raw wool on the outside and of every colour under it', () => {
  const ball = createBall();
  const all = ball.layers().map(({ yarn }) => yarn);
  expect(all.slice(0, BANDS + 1).every((yarn) => yarn === 0)).toBe(true);
  expect(new Set(all).size).toBe(DYES + 1);
  // Somebody who plays with the yarn takes nothing off. Only a scan does, and then whole bands.
  for (let n = 0; n < 500; n++) ball.slide(0.1);
  expect(Math.abs(ball.front().part)).toBe(0);
  for (let n = 0; n < 700; n++) ball.run((BANDS * Math.PI * 2) / 700);
  expect([ball.layers()[0]?.index, Math.abs(ball.front().part)]).toEqual([BANDS, 0]);
});
