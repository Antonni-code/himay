import { type Item, toMarks } from '@himay/map';
import type { Finding } from '@himay/schema';
import { expect, it } from 'vitest';
import { chainOf, frontOf, hotOf, markOf, NOTHING, ownersOf } from '../app/choice.ts';

const item = (id: string, initiator: string | null, more: Partial<Item> = {}): Item => ({
  id,
  initiator,
  name: id,
  url: '',
  type: 'Script',
  owner: 'This site',
  self: true,
  bytes: 1,
  start: 0,
  end: 1,
  failed: false,
  leak: null,
  slow: false,
  ...more,
});
const list = [
  item('r0', null, { bytes: 9 }),
  item('r1', 'r0'),
  item('r2', 'r1', { owner: 'T', self: false, leak: 'confirmed' }),
  item('r3', 'r4'),
  item('r4', 'r3'),
];
const items = new Map(list.map((each) => [each.id, each]));

it('follows who asked for whom up to the page, and survives a circle', () => {
  expect(chainOf(items, 'r2').map(({ id }) => id)).toEqual(['r1', 'r0']);
  expect(chainOf(items, 'r3').map(({ id }) => id)).toEqual(['r4']);
});

it('brings forward the mark that holds a request, also when it is grouped', () => {
  const marks = toMarks(list, 4);
  const group = markOf(marks, 'r4');
  expect(group?.id).toBe('rest:This site');
  expect(hotOf({ ...NOTHING, selected: 'r4' }, items, marks)).toContain('rest:This site');
  expect(hotOf({ ...NOTHING, lens: 'leaks' }, items, marks)).toEqual(new Set(['r2']));
  expect(hotOf(NOTHING, items, marks)).toBeNull();
});

it('lays a company in front that somebody opened, or that a finding is about, but never the site or a crowd', () => {
  const about = (...requests: string[]) => ({ requests }) as Finding;
  const more = new Map([...items, ['r5', item('r5', 'r0', { owner: 'U', self: false })]]);
  expect(frontOf({ ...NOTHING, owner: 'T' }, more)).toBe('T');
  expect(frontOf({ ...NOTHING, finding: 'f' }, more, about('r2'))).toBe('T');
  expect(frontOf({ ...NOTHING, finding: 'f' }, more, about('r1'))).toBeNull();
  expect(frontOf({ ...NOTHING, finding: 'f' }, more, about('r2', 'r5'))).toBeNull();
  expect(frontOf(NOTHING, more)).toBeNull();
});

it('brings all files of an open company forward, and lists the heaviest company first', () => {
  expect(hotOf({ ...NOTHING, owner: 'T' }, items, toMarks(list))).toEqual(new Set(['r2']));
  expect(ownersOf(list).map(({ name, dye, leak }) => [name, dye, leak])).toEqual([
    ['This site', null, false],
    ['T', 0, true],
  ]);
});
