'use client';
import { useLayoutEffect, useRef } from 'react';
import { glide } from './glass.ts';

/** Lets an element travel to its new place whenever `where` changes. */
export function useGlide<Kind extends HTMLElement>(where: unknown) {
  const element = useRef<Kind>(null);
  const old = useRef<{ where: unknown; at: DOMRect } | null>(null);
  useLayoutEffect(() => {
    if (!element.current) return;
    const before = old.current;
    old.current = { where, at: element.current.getBoundingClientRect() };
    if (before && before.where !== where) glide(element.current, before.at);
  });
  return element;
}
