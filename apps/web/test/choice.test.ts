import { type Item, toMarks } from '@himay/map';
import { expect, it } from 'vitest';
import { chainOf, hotOf, markOf, NOTHING } from '../app/choice.ts';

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
