import type { Item, Mark, Tag } from '@himay/map';
import { tell } from './keys.ts';

/** The name of a file goes along with its pin. It changes with every picture, so React stays out of it. */
export function nameTag(
  label: HTMLElement,
  tag: Tag | null,
  { marks, items }: { marks: Mark[]; items: Map<string, Item> },
) {
  const mark = tag && marks.find(({ id }) => id === tag.id);
  label.hidden = !mark;
  if (!mark || !tag) return;
  if (label.dataset.id !== mark.id) {
    const { name, value } = tell(mark, items);
    const [first, second] = label.children;
    if (first) first.textContent = name;
    if (second) second.textContent = value;
    label.dataset.id = mark.id;
  }
  const half = label.offsetWidth / 2 + 8;
  const x = Math.max(half, Math.min(innerWidth - half, tag.x));
  const above = tag.y > label.offsetHeight + 24;
  label.style.transform = `translate(${x.toFixed(1)}px, ${tag.y.toFixed(1)}px) translate(-50%, ${above ? 'calc(-100% - 12px)' : '34px'})`;
}
