'use client';
import {
  createView,
  type Item,
  kind,
  type Lens,
  type Mark,
  type Phase,
  type Placed,
  size,
  type View,
  time as words,
} from '@himay/map';
import { type KeyboardEvent, type RefObject, useEffect, useRef, useState } from 'react';
import { colours, roomFor, solver, WIDE } from './canvas.ts';
import { watchGlass } from './glass.ts';
import { useDrag } from './use-drag.ts';

type Props = {
  run: number;
  phase: Phase;
  items: Map<string, Item>;
  marks: Mark[];
  time: number;
  lens: Lens;
  hot: Set<string> | null;
  selected: string | null;
  open: boolean;
  app: RefObject<HTMLDivElement | null>;
  tug: RefObject<(push: number) => void>;
  onPick: (id: string | null) => void;
  onLens: (lens: Exclude<Lens, null>) => void;
  onPlay: () => void;
  onFlat: (flat: boolean) => void;
};

const LENSES = ['slow', 'calls', 'leaks'] as const;

/** Name and measured values of a mark, for the pointer and for a screen reader. */
function tell(mark: Mark, items: Map<string, Item>) {
  const item = items.get(mark.id);
  const name = item?.name ?? `${mark.members.length} small requests`;
  const took = mark.end === null ? 'not finished' : words(mark.end - mark.start);
  const short = name.length > 40 ? `${name.slice(0, 39)}…` : name;
  return { name: short, value: `${mark.owner} · ${size(mark.bytes)} · ${took}` };
}

export function Stage(props: Props) {
  const { run, phase, items, marks, time, lens, hot, selected, open } = props;
  const canvas = useRef<HTMLCanvasElement>(null);
  const deep = useRef<HTMLCanvasElement>(null);
  const view = useRef<View | null>(null);
  const known = useRef({ items, marks, phase, open });
  known.current = { items, marks, phase, open };
  const { onFlat, app, tug } = props;
  const [focused, setFocused] = useState<string | null>(null);
  const [spoken, setSpoken] = useState('');

  useEffect(() => {
    const element = canvas.current as HTMLCanvasElement;
    const { solve, stop } = solver<Placed>();
    // For tests and films, which have no graphics card: draw in full, or draw flat, however slow.
    const wish = new URLSearchParams(location.search).get('draw');
    const flatten = () => {
      (app.current as HTMLDivElement).dataset.soft = 'true';
      onFlat(true);
    };
    const made = createView(element, {
      solve,
      ...(wish !== 'flat' && { deep: deep.current as HTMLCanvasElement }),
      fixed: wish === 'full',
      onFlat: flatten,
      tag: (id) => {
        const mark = known.current.marks.find((each) => each.id === id);
        return mark ? tell(mark, known.current.items) : null;
      },
    });
    view.current = made;
    if (wish === 'flat') flatten();
    tug.current = made.pluck;
    const unwatch = watchGlass(app.current as HTMLDivElement, (panes) => {
      // What scrolls with a phone's page is faster on the browser's own glass, which moves with the finger.
      const drawn = made.deep() && (innerWidth >= WIDE || known.current.phase === 'empty');
      made.setPanes(drawn ? panes : []);
      (app.current as HTMLDivElement).dataset.soft = String(!drawn);
    });
    const clear = matchMedia('(prefers-reduced-transparency: reduce)');
    const thicken = () => made.setSolid(clear.matches);
    thicken();
    clear.addEventListener('change', thicken);
    const follow = (event: PointerEvent) =>
      made.follow(event.clientX, event.clientY, event.pointerType === 'mouse' && event.target === element);
    addEventListener('pointermove', follow, { passive: true });
    const dark = matchMedia('(prefers-color-scheme: dark)');
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    const paint = () => made.setColours(colours(element));
    const settle = () => made.setState({ still: calm.matches });
    const observer = new ResizeObserver(() => fit(made, element, known.current));
    paint();
    settle();
    observer.observe(element);
    dark.addEventListener('change', paint);
    calm.addEventListener('change', settle);
    document.addEventListener('visibilitychange', made.wake);
    void document.fonts.ready.then(paint);
    Object.assign(window, { himayFrames: made.frames });
    return () => {
      observer.disconnect();
      unwatch();
      clear.removeEventListener('change', thicken);
      removeEventListener('pointermove', follow);
      dark.removeEventListener('change', paint);
      calm.removeEventListener('change', settle);
      document.removeEventListener('visibilitychange', made.wake);
      made.stop();
      stop();
    };
  }, [onFlat, app, tug]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: the panels that cover the canvas come and go with these
  useEffect(() => {
    if (view.current && canvas.current) fit(view.current, canvas.current, known.current);
    // On a phone the words are below the map, so what was picked there would light up out of sight.
    if (open && canvas.current?.offsetParent) scrollTo(0, 0);
  }, [phase, open]);
  useEffect(() => view.current?.setState({ phase, time, lens }), [phase, time, lens]);
  useEffect(() => view.current?.setState({ hot, selected, focused }), [hot, selected, focused]);
  const last = useRef(run);
  useEffect(() => {
    view.current?.setMarks(marks, last.current !== run);
    last.current = run;
  }, [marks, run]);

  const keys = (event: KeyboardEvent) => {
    const seen = marks.filter(({ start }) => start <= time).sort((a, b) => a.start - b.start);
    if (!seen.length || event.metaKey || event.ctrlKey || event.altKey) return;
    const here = seen.findIndex(({ id }) => id === focused);
    const go = (to: Mark | undefined) => {
      if (!to) return;
      const { name, value } = tell(to, items);
      const what = items.get(to.id);
      setFocused(to.id);
      setSpoken(
        `${name}. ${what ? `${kind(what.type)}. ` : ''}${value}.${to.leak ? ` Leak, ${to.leak}.` : ''}`,
      );
    };
    const owners = [...new Set(seen.map(({ owner }) => owner))];
    const owner = owners.indexOf(seen[here]?.owner ?? '');
    const next = (by: number) => owners[(Math.max(0, owner) + by + owners.length) % owners.length];
    const number = '123'.indexOf(event.key);
    if (event.key === 'ArrowRight') go(seen[(here + 1) % seen.length]);
    else if (event.key === 'ArrowLeft') go(seen.at(here < 0 ? -1 : here - 1));
    else if (event.key === 'ArrowDown') go(seen.find((mark) => mark.owner === next(1)));
    else if (event.key === 'ArrowUp') go(seen.find((mark) => mark.owner === next(-1)));
    else if (event.key === 'Enter' && focused) props.onPick(focused);
    else if (event.key === ' ') props.onPlay();
    else if (event.key.length === 1 && number >= 0) props.onLens(LENSES[number] ?? 'slow');
    else return;
    event.preventDefault();
  };

  const live = phase === 'scanning' || phase === 'done' || phase === 'partial';
  const pointer = useDrag(view, live ? props.onPick : undefined);
  return (
    <div className="stage">
      <canvas ref={deep} className="deep" />
      <canvas
        ref={canvas}
        className="flat"
        tabIndex={live ? 0 : -1}
        role={live ? 'application' : 'img'}
        aria-label={
          live
            ? 'Map of the page load. Left and right arrows move between requests, up and down between owners. Enter opens one, Space replays, 1 to 3 change the lens. The list view shows the same requests.'
            : 'A whole ball of thread: a page before it is taken apart'
        }
        onKeyDown={live ? keys : undefined}
        onBlur={() => setFocused(null)}
        {...pointer}
      />
      <div className="hidden" aria-live="polite">
        {spoken}
      </div>
    </div>
  );
}

function fit(view: View, canvas: HTMLCanvasElement, state: { phase: Phase; open: boolean }): void {
  const { width, height } = canvas.getBoundingClientRect();
  if (!width || !height) return;
  view.resize(roomFor(width, height, state.phase, state.open), Math.min(2, devicePixelRatio || 1));
}
