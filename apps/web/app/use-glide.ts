'use client';
import { useLayoutEffect, useRef } from 'react';
import { WIDE } from './canvas.ts';
import { glide } from './glass.ts';

/**
 * Lets the panes in an element travel to their new place whenever `where` changes. Where the view draws the glass, it
 * carries the words along from here on.
 */
export function useGlide<Kind extends HTMLElement>(where: unknown) {
  const element = useRef<Kind>(null);
  const old = useRef<{ where: unknown; at: DOMRect[] } | null>(null);
  useLayoutEffect(() => {
    if (!element.current) return;
    const panes = [...element.current.querySelectorAll<HTMLElement>('[data-glass]')];
    const before = old.current;
    const drawn =
      element.current.closest<HTMLElement>('.app')?.dataset.soft === 'false' && innerWidth >= WIDE;
    old.current = { where, at: panes.map((pane) => pane.getBoundingClientRect()) };
    if (!before || before.where === where) return;
    for (const [at, pane] of panes.entries()) {
      const from = before.at[at];
      if (from) glide(pane, from, drawn);
    }
  });
  return element;
}
