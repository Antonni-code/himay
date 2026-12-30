import { describe, expect, it } from 'vitest';
import { addEvent, type Item, MOST_MARKS, toMarks } from '../src/index.ts';
import { item, items } from './given.ts';

describe('toMarks', () => {
  it('gives every request its own mark while they fit', () => {
    expect(toMarks(items(MOST_MARKS))).toHaveLength(MOST_MARKS);
  });

  it('groups small ones past that, and loses nobody', () => {
    const list = items(3000);
    list[5] = item(5, { bytes: 0, leak: 'confirmed' });
    list[7] = item(7, { bytes: 0, slow: true });
    const marks = toMarks(list);
    expect(marks.length).toBeLessThanOrEqual(MOST_MARKS);
    expect(marks.flatMap(({ members }) => members).sort()).toEqual(list.map(({ id }) => id).sort());
    expect(marks.reduce((sum, { bytes }) => sum + bytes, 0)).toBe(
      list.reduce((sum, { bytes }) => sum + bytes, 0),
    );
    for (const id of ['r0', 'r5', 'r7']) expect(marks.find((mark) => mark.id === id)?.members).toEqual([id]);
    const ids = new Set(marks.map(({ id }) => id));
    expect(marks.every(({ parent }) => parent === null || ids.has(parent))).toBe(true);
  });
});

it('follows live events, and marks personal data that leaves', () => {
  const items = new Map<string, Item>();
  const request = {
    id: 'r1',
    url: 'https://t.example/c?em={email}',
    host: 't.example',
    type: 'Image',
    initiator: 'r0',
    owner: { name: 't.example', via: 'unknown' as const },
    timing: { asked: 5, sent: null, firstByte: null, end: null },
    sent: [{ name: 'em', place: 'query' as const, kind: 'email' as const, length: 9 }],
  };
  addEvent(items, { type: 'request', request });
  expect(items.get('r1')).toMatchObject({ leak: 'confirmed', end: null, self: false });
  addEvent(items, { type: 'end', id: 'r1', at: 40, bytes: 12, status: 200, failed: false });
  expect(items.get('r1')).toMatchObject({ end: 40, bytes: 12 });
});
