import { DYES } from '../src/dye.ts';
import type { Colours, Item } from '../src/index.ts';

export const item = (n: number, more: Partial<Item> = {}): Item => ({
  id: `r${n}`,
  name: `${n}.js`,
  url: `https://shop.example/${n}.js`,
  type: 'Script',
  initiator: n ? 'r0' : null,
  owner: n % 3 ? `Service ${n % 7}` : 'This site',
  self: n % 3 === 0,
  bytes: n * 100,
  start: n,
  end: n + 50,
  failed: false,
  leak: null,
  slow: false,
  ...more,
});
/** A page with this many files, two thirds of them from up to seven companies. */
export const items = (count: number) => Array.from({ length: count }, (_, n) => item(n));

const row = (first: number) => Array.from({ length: DYES }, (_, n) => `rgb(${first}, ${n * 20}, 90)`);
export const colours: Colours = {
  table: 'rgb(42, 69, 200)',
  type: 'rgb(246, 231, 196)',
  wool: 'rgb(243, 226, 189)',
  leak: 'rgb(232, 35, 26)',
  cloth: 'rgb(251, 245, 232)',
  ink: 'rgb(35, 34, 43)',
  mute: 'rgb(92, 88, 102)',
  warn: 'rgb(194, 23, 15)',
  sans: 'sans',
  dyes: row(200),
  tables: row(20),
  dark: false,
};
