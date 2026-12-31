'use client';
import { useLayoutEffect, useRef } from 'react';

/**
 * Lets a form travel to its new place and size whenever `where` changes. Where the view draws the glass, that carries the
 * words along: here they only stay where they were until the next picture.
 */
export function useGlide<Kind extends HTMLElement>(where: unknown) {
  const element = useRef<Kind>(null);
  const old = useRef<{ where: unknown; at: DOMRect } | null>(null);
  useLayoutEffect(() => {
    if (!element.current) return;
    const before = old.current;
    const now = element.current.getBoundingClientRect();
    old.current = { where, at: now };
    if (!before || before.where === where || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const [dx, dy] = [before.at.left - now.left, before.at.top - now.top];
    if (Math.hypot(dx, dy) < 2) return;
    if (element.current.closest<HTMLElement>('.app')?.dataset.soft === 'false') {
      const by = before.at.right - now.right;
      for (const part of element.current.querySelectorAll<HTMLElement>('input, span'))
        part.style.transform = `translate(${part.matches('span') ? by : dx}px, ${dy}px)`;
      return;
    }
    const [easing, width] = [getComputedStyle(element.current).getPropertyValue('--flow'), before.at.width];
    element.current.animate(
      [{ transform: `translate(${dx}px, ${dy}px)`, width: `${width}px` }, { transform: 'none' }],
      { duration: 620, easing },
    );
  });
  return element;
}
