'use client';
import { isWhole, type Lens, toMarks } from '@himay/map';
import { type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type Choice, hotOf, markOf, NOTHING, ownersOf } from './choice.ts';
import { Details } from './details.tsx';
import { List } from './list.tsx';
import { Panel } from './panel.tsx';
import { Stage } from './stage.tsx';
import { Timeline } from './timeline.tsx';
import { usePlayer } from './use-player.ts';
import { useScan } from './use-scan.ts';

const LENSES: [Exclude<Lens, null>, string][] = [
  ['slow', 'Slow'],
  ['calls', 'Calls'],
  ['leaks', 'Leaks'],
];

export function Scanner() {
  const { scan, start, clear } = useScan();
  const { run, phase, items: list } = scan;
  const [url, setUrl] = useState('');
  const [asList, setAsList] = useState(false);
  const [choice, setChoice] = useState<Choice>(NOTHING);
  const field = useRef<HTMLInputElement>(null);
  const before = useRef<Element | null>(null);

  const items = useMemo(() => new Map(list.map((item) => [item.id, item])), [list]);
  const marks = useMemo(() => toMarks(list), [list]);
  const owners = useMemo(() => ownersOf(list), [list]);
  const length = useMemo(() => list.reduce((far, { start: s, end }) => Math.max(far, end ?? s), 0), [list]);
  const { time, playing, seek, toggle } = usePlayer(length, run);
  const hot = useMemo(() => hotOf(choice, items, marks), [choice, items, marks]);
  const live = !isWhole(phase);
  const open = live && choice.selected !== null;

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new scan starts with nothing chosen
  useEffect(() => setChoice(NOTHING), [run]);

  const now = useRef({ time, items });
  now.current = { time, items };
  const pick = useCallback(
    (id: string | null) => {
      // A request that has not started yet at this moment moves the clock to its start.
      const start = id ? now.current.items.get(id)?.start : undefined;
      if (start !== undefined && start > now.current.time) seek(start);
      if (id && !document.activeElement?.closest('.sheet')) before.current = document.activeElement;
      setChoice((old) => ({ ...old, selected: id, owner: id ? old.owner : null }));
    },
    [seek],
  );
  const close = useCallback(() => {
    setChoice((old) => ({ ...old, selected: null }));
    if (before.current instanceof HTMLElement) before.current.focus({ preventScroll: true });
  }, []);
  const owner = useCallback(
    (name: string) =>
      setChoice((old) => ({ lens: null, selected: null, owner: old.owner === name ? null : name })),
    [],
  );
  const lens = useCallback(
    (next: Lens) =>
      setChoice((old) => ({ owner: null, selected: null, lens: old.lens === next ? null : next })),
    [],
  );
  const again = useCallback(() => {
    clear();
    field.current?.focus();
    field.current?.select();
  }, [clear]);

  useEffect(() => {
    const leave = ({ key }: KeyboardEvent) => {
      if (key !== 'Escape') return;
      if (open) close();
      else setChoice(NOTHING);
    };
    addEventListener('keydown', leave);
    return () => removeEventListener('keydown', leave);
  }, [open, close]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!url.trim()) return field.current?.focus();
    setAsList(false);
    field.current?.blur();
    void start(url.trim());
  };
  const chosen = markOf(marks, choice.selected);

  return (
    <div className="app" data-phase={phase} data-live={live} data-list={asList && live} data-open={open}>
      <header>
        <button type="button" className="logo" onClick={clear} aria-label="Himay, start again">
          himay
        </button>
        <form onSubmit={submit}>
          <input
            ref={field}
            aria-label="Web address"
            autoCapitalize="none"
            autoComplete="url"
            autoCorrect="off"
            inputMode="url"
            placeholder="shop.example"
            spellCheck={false}
            value={url}
            onChange={(event) => setUrl(event.target.value)}
          />
          <button type="submit" disabled={phase === 'scanning'}>
            {phase === 'scanning' ? 'Scanning' : 'Scan'}
          </button>
        </form>
        {live && (
          <button type="button" className="switch" aria-pressed={asList} onClick={() => setAsList(!asList)}>
            List
          </button>
        )}
      </header>
      <main>
        <Stage
          {...{ run, phase, items, marks, time, hot, open }}
          lens={choice.lens}
          selected={chosen?.id ?? null}
          onPick={pick}
          onLens={lens}
          onPlay={toggle}
        />
        <Panel scan={scan} owners={owners} choice={choice} onOwner={owner} onPick={pick} onAgain={again} />
        {live && (
          <>
            <fieldset className="lens" aria-label="Lens">
              {LENSES.map(([id, name]) => (
                <button
                  key={id}
                  type="button"
                  data-lens={id}
                  aria-pressed={choice.lens === id}
                  onClick={() => lens(id)}
                >
                  {name}
                </button>
              ))}
            </fieldset>
            <Timeline
              items={list}
              live={phase === 'scanning'}
              onSeek={seek}
              onPlay={toggle}
              {...{ length, time, playing }}
            />
          </>
        )}
        {live && asList && <List owners={owners} selected={choice.selected} onPick={pick} />}
        {open && choice.selected && (
          <Details
            id={choice.selected}
            report={scan.report}
            onPick={pick}
            onClose={close}
            {...{ items, marks }}
          />
        )}
      </main>
    </div>
  );
}
