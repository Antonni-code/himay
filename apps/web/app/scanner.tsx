'use client';
import { isWhole, toMarks } from '@himay/map';
import { type FormEvent, useCallback, useMemo, useRef, useState } from 'react';
import { Beside } from './beside.tsx';
import { frontOf, hotOf, markOf, ownersOf } from './choice.ts';
import { Lenses } from './lenses.tsx';
import { List } from './list.tsx';
import { Mark } from './mark.tsx';
import { Mode } from './mode.tsx';
import { Panel } from './panel.tsx';
import { EXAMPLE } from './shelf.ts';
import { Stage } from './stage.tsx';
import { Timeline } from './timeline.tsx';
import { useChoice } from './use-choice.ts';
import { useGlide } from './use-glide.ts';
import { usePlayer } from './use-player.ts';
import { useScan } from './use-scan.ts';
import { Ways } from './ways.tsx';

export function Scanner() {
  const { scan, start, clear, open: reopen } = useScan();
  const { run, phase, items: list } = scan;
  const [url, setUrl] = useState('');
  const [asList, setAsList] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const form = useGlide<HTMLFormElement>(phase === 'empty');
  /** Rolls the ball on the table. */
  const tug = useRef<(much: number) => void>(() => {});
  /** True where the graphics card cannot be used. */
  const [flat, setFlat] = useState(false);
  /** The words are printed on the table now, so those of the page step back. */
  const [printed, setPrinted] = useState(false);
  const onReady = useCallback(() => setPrinted(true), []);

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
  /** While a page loads there is only the table. Everything to look closer with comes when it is done. */
  const settled = live && phase !== 'scanning';
  const open = live && opened;

  const again = useCallback(() => {
    clear();
    field.current?.focus();
    field.current?.select();
  }, [clear]);

  /** The address as typed. The report only holds it without private values, which may not be enough to scan it. */
  const typed = useRef('');
  const example = scan.id === EXAMPLE;
  const known = scan.report && !/[{…]/.test(scan.report.url) ? scan.report.url : '';
  const repeat = example ? '' : typed.current || known;

  const go = (to: string) => {
    typed.current = to;
    setAsList(false);
    void start(to);
  };
  const onRepeat = repeat ? () => go(repeat) : undefined;
  const visit = (id: string) => {
    typed.current = '';
    reopen(id);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!url.trim()) return field.current?.focus();
    field.current?.blur();
    go(url.trim());
  };
  const chosen = markOf(marks, choice.selected);

  return (
    <div
      className="app"
      data-phase={phase}
      data-live={live}
      data-list={asList && settled}
      data-open={open}
      data-flat={flat}
      data-printed={printed}
      // The browser's own glass, until the view has drawn its own. It changes both of these itself.
      data-soft="true"
      data-pale="false"
    >
      <header className={live ? 'glass' : undefined} data-glass={live ? 'header' : undefined}>
        <button type="button" className="logo" onClick={clear} aria-label="Himay, start again">
          <Mark />
          <span translate="no">himay</span>
        </button>
      </header>
      <Mode />
      {phase === 'empty' && <Ways onOpen={visit} />}
      <form ref={form} onSubmit={submit}>
        <div className="field glass" data-glass="field">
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
              tug.current(1.1);
            }}
          />
        </div>
        <button type="submit" className="go glass" data-glass="go" disabled={phase === 'scanning'}>
          <span>{phase === 'scanning' ? 'Scanning' : 'Scan'}</span>
        </button>
      </form>
      <main>
        <Stage
          {...{ run, phase, items, marks, time, hot, open, tug, onReady }}
          host={scan.host}
          lens={finding?.lens ?? choice.lens}
          selected={chosen?.id ?? null}
          owner={frontOf(choice, items, finding)}
          onPick={pick}
          onOwner={owner}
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
          onOpen={visit}
          onRepeat={onRepeat}
        />
        {settled && (
          <>
            <Lenses active={choice.lens} onLens={lens} />
            <button
              type="button"
              className="switch glass"
              data-glass="switch"
              aria-pressed={asList}
              onClick={() => setAsList(!asList)}
            >
              List
            </button>
            <Timeline items={list} hot={hot} onSeek={seek} onPlay={toggle} {...{ length, time, playing }} />
          </>
        )}
        {settled && asList && <List owners={owners} selected={choice.selected} onPick={pick} />}
        {open && (
          <Beside
            {...{ choice, finding, items, marks }}
            owner={owners.find(({ name }) => name === choice.owner)}
            host={scan.host}
            report={scan.report}
            onPick={pick}
            onFind={find}
            onBack={back}
            onRepeat={onRepeat}
          />
        )}
      </main>
    </div>
  );
}
