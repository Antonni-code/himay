'use client';
import type { Item, Lens } from '@himay/map';
import { useCallback, useEffect, useRef, useState } from 'react';
import { type Choice, NOTHING } from './choice.ts';

type Clock = { time: number; items: Map<string, Item>; seek: (to: number) => void };

/** What is open or singled out, and where the keyboard was before it opened. */
export function useChoice(run: number, clock: Clock) {
  const [choice, setChoice] = useState<Choice>(NOTHING);
  const from = useRef<Element | null>(null);
  const now = useRef(clock);
  now.current = clock;

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new scan starts with nothing chosen
  useEffect(() => setChoice(NOTHING), [run]);

  const leaveFrom = useCallback(() => {
    if (!document.activeElement?.closest('.sheet')) from.current = document.activeElement;
  }, []);
  const pick = useCallback(
    (id: string | null) => {
      const { items, time, seek } = now.current;
      // A request that has not started yet at this moment moves the clock to its start.
      const start = id ? items.get(id)?.start : undefined;
      if (start !== undefined && start > time) seek(start);
      if (id) leaveFrom();
      // A file of somebody else leads away from the company that was open.
      const owner = (id && items.get(id)?.owner) || null;
      setChoice((old) =>
        id
          ? { ...old, selected: id, share: false, owner: old.owner === owner ? owner : null }
          : { ...NOTHING, lens: old.lens },
      );
    },
    [leaveFrom],
  );
  const find = useCallback(
    (finding: string) => {
      leaveFrom();
      now.current.seek(Number.POSITIVE_INFINITY);
      setChoice((old) => ({ ...NOTHING, lens: old.lens, finding: old.finding === finding ? null : finding }));
    },
    [leaveFrom],
  );
  /** One step back: from a file to the finding or the company it was opened from, then to the table. */
  const back = useCallback(() => {
    const nested = choice.selected !== null && (choice.finding !== null || choice.owner !== null);
    setChoice((old) => (nested ? { ...old, selected: null } : { ...NOTHING, lens: old.lens }));
    if (!nested && from.current instanceof HTMLElement) from.current.focus();
  }, [choice]);
  const share = useCallback(() => {
    leaveFrom();
    setChoice((old) => ({ ...NOTHING, share: !old.share }));
  }, [leaveFrom]);
  const owner = useCallback(
    (name: string) => {
      const { items, time, seek } = now.current;
      const first = [...items.values()].reduce(
        (least, { owner: by, start }) => (by === name ? Math.min(least, start) : least),
        Number.POSITIVE_INFINITY,
      );
      if (first > time) seek(first);
      leaveFrom();
      setChoice((old) => ({
        ...NOTHING,
        lens: old.lens,
        owner: old.owner === name && !old.selected ? null : name,
      }));
    },
    [leaveFrom],
  );
  const lens = useCallback(
    (next: Lens) => setChoice((old) => ({ ...NOTHING, lens: old.lens === next ? null : next })),
    [],
  );

  const open = [choice.selected, choice.finding, choice.owner].some(Boolean) || choice.share;
  useEffect(() => {
    const leave = ({ key }: KeyboardEvent) => {
      if (key !== 'Escape') return;
      if (open) back();
      else setChoice(NOTHING);
    };
    addEventListener('keydown', leave);
    return () => removeEventListener('keydown', leave);
  }, [open, back]);

  return { choice, open, pick, find, back, owner, lens, share };
}
