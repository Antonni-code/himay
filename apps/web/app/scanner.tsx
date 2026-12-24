'use client';
import { isWhole, type Lens, toMarks } from '@himay/map';
import { type FormEvent, useCallback, useMemo, useRef, useState } from 'react';
import { hotOf, markOf, ownersOf } from './choice.ts';
import { Details } from './details.tsx';
import { List } from './list.tsx';
import { Panel } from './panel.tsx';
import { Problem } from './problem.tsx';
import { Share } from './share.tsx';
import { Sheet } from './sheet.tsx';
import { Stage } from './stage.tsx';
import { Timeline } from './timeline.tsx';
import { useChoice } from './use-choice.ts';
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
  const field = useRef<HTMLInputElement>(null);

  const items = useMemo(() => new Map(list.map((item) => [item.id, item])), [list]);
  const marks = useMemo(() => toMarks(list), [list]);
  const owners = useMemo(() => ownersOf(list), [list]);
  const length = useMemo(() => list.reduce((far, { start: s, end }) => Math.max(far, end ?? s), 0), [list]);
  const { time, playing, seek, toggle } = usePlayer(length, run);
  const {
    choice,
    open: opened,
    pick,
    find,
    back,
    owner,
    lens,
    share,
  } = useChoice(run, { time, items, seek });
  const finding = scan.report?.findings.find(({ fingerprint }) => fingerprint === choice.finding);
  const hot = useMemo(() => hotOf(choice, items, marks, finding), [choice, items, marks, finding]);
  const live = !isWhole(phase);
  const open = live && opened;

  const again = useCallback(() => {
    clear();
    field.current?.focus();
    field.current?.select();
  }, [clear]);

  /** The address as typed. The report only holds it without private values, which may not be enough to scan it. */
  const typed = useRef('');
  const known = scan.report && !/[{…]/.test(scan.report.url) ? scan.report.url : '';
  const repeat = typed.current || known;

  const go = (to: string) => {
    typed.current = to;
    setAsList(false);
    void start(to);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!url.trim()) return field.current?.focus();
    field.current?.blur();
    go(url.trim());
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
          lens={finding?.lens ?? choice.lens}
          selected={chosen?.id ?? null}
          onPick={pick}
          onLens={lens}
          onPlay={toggle}
        />
        <Panel
          {...{ scan, owners, choice }}
          onOwner={owner}
          onPick={pick}
          onFind={find}
          onAgain={again}
          onShare={share}
          onRepeat={repeat ? () => go(repeat) : undefined}
        />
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
        {open && (
          <Sheet
            key={choice.selected ?? choice.finding ?? 'share'}
            label={choice.selected ? 'Selected request' : finding ? 'Finding' : 'Share'}
            nested={choice.selected !== null && finding !== undefined}
            onBack={back}
          >
            {choice.selected ? (
              <Details
                id={choice.selected}
                report={scan.report}
                onPick={pick}
                onFind={find}
                {...{ items, marks }}
              />
            ) : (
              scan.report &&
              (finding ? (
                <Problem {...{ finding, items }} report={scan.report} onPick={pick} />
              ) : (
                <Share {...{ items }} report={scan.report} />
              ))
            )}
          </Sheet>
        )}
      </main>
    </div>
  );
}
