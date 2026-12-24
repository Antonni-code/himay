import type { Item, Mark } from './types.ts';

export const MOST_MARKS = 300;

const alone = (item: Item): Mark => ({
  id: item.id,
  owner: item.owner,
  self: item.self,
  bytes: item.bytes,
  start: item.start,
  end: item.end,
  leak: item.leak,
  members: [item.id],
  parent: item.initiator,
});

/**
 * One mark per request while they fit. Past that, the small ones of each owner share a mark. Leaks, slow files and
 * the page itself always keep their own, because those are what people come to see.
 */
export function toMarks(items: Item[], most = MOST_MARKS): Mark[] {
  if (items.length <= most) return items.map(alone);
  const owners = new Set(items.map(({ owner }) => owner)).size;
  const weight = (item: Item) =>
    (item.id === 'r0' ? 4e9 : item.leak ? 3e9 : item.slow ? 2e9 : 0) + item.bytes;
  const kept = new Set(
    [...items]
      .sort((a, b) => weight(b) - weight(a) || a.start - b.start || (a.id < b.id ? -1 : 1))
      .slice(0, Math.max(1, most - owners))
      .map(({ id }) => id),
  );
  const marks: Mark[] = [];
  const rest = new Map<string, Mark>();
  const home = new Map<string, string>();
  for (const item of items) {
    if (kept.has(item.id)) {
      marks.push(alone(item));
      continue;
    }
    const id = `rest:${item.owner}`;
    home.set(item.id, id);
    const group = rest.get(item.owner);
    if (!group) {
      const mark = { ...alone(item), id, parent: null };
      rest.set(item.owner, mark);
      marks.push(mark);
      continue;
    }
    group.bytes += item.bytes;
    group.start = Math.min(group.start, item.start);
    group.end = group.end === null || item.end === null ? null : Math.max(group.end, item.end);
    group.members.push(item.id);
    group.leak = group.leak ?? item.leak;
  }
  for (const mark of marks) if (mark.parent) mark.parent = home.get(mark.parent) ?? mark.parent;
  return marks;
}
