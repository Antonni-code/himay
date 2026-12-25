'use client';
import { isWhole, toMarks } from '@himay/map';
import { type FormEvent, useCallback, useMemo, useRef, useState } from 'react';
import { hotOf, markOf, ownersOf } from './choice.ts';
import { Details } from './details.tsx';
import { Lenses } from './lenses.tsx';
import { List } from './list.tsx';
import { Mark } from './mark.tsx';
import { Mode } from './mode.tsx';
import { Panel } from './panel.tsx';
import { Problem } from './problem.tsx';
import { Share } from './share.tsx';
import { Sheet } from './sheet.tsx';
import { Stage } from './stage.tsx';
import { Timeline } from './timeline.tsx';
import { useChoice } from './use-choice.ts';
import { useGlide } from './use-glide.ts';
import { usePlayer } from './use-player.ts';
import { useScan } from './use-scan.ts';

export function Scanner() {
  const { scan, start, clear } = useScan();
  const { run, phase, items: list } = scan;
  const [url, setUrl] = useState('');
  const [asList, setAsList] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const app = useRef<HTMLDivElement>(null);
  const form = useGlide<HTMLFormElement>(phase === 'empty');
  /** Pulls at the thread in the map. */
  const tug = useRef<(push: number) => void>(() => {});
  /** True where nothing can be drawn in space: the browser's own glass takes over. */
  const [flat, setFlat] = useState(false);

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
    tug.current(1500);
    go(url.trim());
  };
  const chosen = markOf(marks, choice.selected);

  return (
    <div
      className="app"
      ref={app}
      data-phase={phase}
      data-live={live}
      data-list={asList && live}
      data-open={open}
      data-flat={flat}
      // The browser's own glass, until the view has drawn its own. It changes this itself.
      data-soft="true"
    >
      <header>
        <button type="button" className="logo" onClick={clear} aria-label="Himay, start again">
          <Mark />
          <span translate="no">himay</span>
        </button>
      </header>
      <Mode />
      {phase === 'empty' && (
        <a className="for-ai" data-glass="for-ai" href="/connect">
          Connect your AI
        </a>
      )}
      <form ref={form} onSubmit={submit}>
        <div className="field" data-glass="field">
          <input
            ref={field}
            name="address"
            aria-label="Web address"
            autoCapitalize="none"
            autoComplete="url"
            autoCorrect="off"
            inputMode="url"
            placeholder="shop.example"
            spellCheck={false}
            value={url}
            onChange={(event) => {
              setUrl(event.target.value);
              tug.current(110);
            }}
          />
        </div>
        <button type="submit" className="go" data-glass="go" disabled={phase === 'scanning'}>
          {phase === 'scanning' ? 'Scanning' : 'Scan'}
        </button>
      </form>
      <main>
        <Stage
          {...{ run, phase, items, marks, time, hot, open, app, tug }}
          lens={finding?.lens ?? choice.lens}
          selected={chosen?.id ?? null}
          onPick={pick}
          onLens={lens}
          onPlay={toggle}
          onFlat={setFlat}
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
            <Lenses active={choice.lens} onLens={lens} />
            <button
              type="button"
              className="switch"
              data-glass="switch"
              aria-pressed={asList}
              onClick={() => setAsList(!asList)}
            >
              List
            </button>
            <Timeline
              items={list}
              hot={hot}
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
            label={choice.selected ? 'Selected file' : finding ? 'Finding' : 'Share'}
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
