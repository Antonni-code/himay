import { type Item, kind, type Lens, type Mark, size, time as words } from '@himay/map';
import type { KeyboardEvent } from 'react';

const LENSES = ['slow', 'calls', 'leaks'] as const;

/** Name and measured values of a file, for the pointer and for a screen reader. */
export function tell(mark: Mark, items: Map<string, Item>) {
  const item = items.get(mark.id);
  const name = item?.name ?? `${mark.members.length} small requests`;
  const took = mark.end === null ? 'not finished' : words(mark.end - mark.start);
  const short = name.length > 40 ? `${name.slice(0, 39)}…` : name;
  return { name: short, value: `${mark.owner} · ${size(mark.bytes)} · ${took}` };
}

type Doing = {
  marks: Mark[];
  items: Map<string, Item>;
  time: number;
  focused: string | null;
  onFocus: (id: string, spoken: string) => void;
  onPick: (id: string) => void;
  onPlay: () => void;
  onLens: (lens: Exclude<Lens, null>) => void;
};

/** Everything a hand can do on the table, with keys: left and right between files, up and down between companies. */
export function press(event: KeyboardEvent, doing: Doing): void {
  const { marks, items, time, focused, onFocus, onPick, onPlay, onLens } = doing;
  const seen = marks.filter(({ start }) => start <= time).sort((a, b) => a.start - b.start);
  if (!seen.length || event.metaKey || event.ctrlKey || event.altKey) return;
  const here = seen.findIndex(({ id }) => id === focused);
  const go = (to: Mark | undefined) => {
    if (!to) return;
    const { name, value } = tell(to, items);
    const what = items.get(to.id);
    const leak = to.leak ? ` Leak, ${to.leak}.` : '';
    onFocus(to.id, `${name}. ${what ? `${kind(what.type)}. ` : ''}${value}.${leak}`);
  };
  const owners = [...new Set(seen.map(({ owner }) => owner))];
  const owner = owners.indexOf(seen[here]?.owner ?? '');
  const next = (by: number) => owners[(Math.max(0, owner) + by + owners.length) % owners.length];
  const number = '123'.indexOf(event.key);
  if (event.key === 'ArrowRight') go(seen[(here + 1) % seen.length]);
  else if (event.key === 'ArrowLeft') go(seen.at(here < 0 ? -1 : here - 1));
  else if (event.key === 'ArrowDown') go(seen.find((mark) => mark.owner === next(1)));
  else if (event.key === 'ArrowUp') go(seen.find((mark) => mark.owner === next(-1)));
  else if (event.key === 'Enter' && focused) onPick(focused);
  else if (event.key === ' ') onPlay();
  else if (event.key.length === 1 && number >= 0) onLens(LENSES[number] ?? 'slow');
  else return;
  event.preventDefault();
}
