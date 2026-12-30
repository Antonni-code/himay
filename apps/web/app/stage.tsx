'use client';
import {
  createView,
  type Found,
  type Item,
  type Lens,
  type Mark,
  type Phase,
  type Tag,
  type View,
} from '@himay/map';
import { type RefObject, useEffect, useRef, useState } from 'react';
import { colours, roomFor, wish } from './canvas.ts';
import { press, tell } from './keys.ts';
import { useHand } from './use-hand.ts';

type Props = {
  run: number;
  phase: Phase;
  host: string;
  items: Map<string, Item>;
  marks: Mark[];
  time: number;
  lens: Lens;
  hot: Set<string> | null;
  selected: string | null;
  /** The company whose ball lies in front. */
  owner: string | null;
  open: boolean;
  tug: RefObject<(much: number) => void>;
  onPick: (id: string | null) => void;
  onOwner: (name: string) => void;
  onLens: (lens: Exclude<Lens, null>) => void;
  onPlay: () => void;
  onFlat: (flat: boolean) => void;
  onReady: () => void;
};

const LIVE =
  'Table with one ball of yarn for each company. Left and right arrows move between files, up and down between companies. Enter opens a file, Space replays, 1 to 3 change what you look at. The list shows the same files.';

export function Stage(props: Props) {
  const { run, phase, host, items, marks, time, lens, hot, selected, owner, open } = props;
  const canvas = useRef<HTMLCanvasElement>(null);
  const deep = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLDivElement>(null);
  const view = useRef<View | null>(null);
  const known = useRef({ items, marks, phase, open });
  known.current = { items, marks, phase, open };
  const { onFlat, onReady, tug } = props;
  const [focused, setFocused] = useState<string | null>(null);
  const [spoken, setSpoken] = useState('');

  useEffect(() => {
    const element = canvas.current as HTMLCanvasElement;
    const made = createView(element, {
      ...(wish !== 'flat' && { deep: deep.current as HTMLDivElement }),
      fixed: wish === 'full',
      onSpace: (drawn) => onFlat(!drawn),
      onTag: (tag) => name(label.current as HTMLDivElement, tag, known.current),
      onReady,
    });
    view.current = made;
    if (wish === 'flat') onFlat(true);
    tug.current = made.tug;
    const dark = matchMedia('(prefers-color-scheme: dark)');
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    const paint = () => made.setColours(colours(element));
    const settle = () => made.setState({ still: calm.matches });
    const observer = new ResizeObserver(() => fit(made, element, known.current));
    paint();
    settle();
    observer.observe(element);
    dark.addEventListener('change', paint);
    addEventListener('look', paint);
    calm.addEventListener('change', settle);
    document.addEventListener('visibilitychange', made.wake);
    void document.fonts.load('900 40px "Mona Sans Variable"').then(made.letters);
    Object.assign(window, { himayFrames: made.frames });
    return () => {
      observer.disconnect();
      dark.removeEventListener('change', paint);
      removeEventListener('look', paint);
      calm.removeEventListener('change', settle);
      document.removeEventListener('visibilitychange', made.wake);
      made.stop();
    };
  }, [onFlat, onReady, tug]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: the cards that cover the table come and go with these
  useEffect(() => {
    if (view.current && canvas.current) fit(view.current, canvas.current, known.current);
    // On a phone the words are below the table, so what was picked there would happen out of sight.
    if (open && canvas.current?.offsetParent) scrollTo(0, 0);
  }, [phase, open]);
  useEffect(() => view.current?.setState({ phase, time, lens, host }), [phase, time, lens, host]);
  useEffect(() => view.current?.setState({ hot, selected, focused, owner }), [hot, selected, focused, owner]);
  const last = useRef(run);
  useEffect(() => {
    view.current?.setMarks(marks, last.current !== run);
    last.current = run;
  }, [marks, run]);

  const live = phase === 'scanning' || phase === 'done' || phase === 'partial';
  const { onPick, onOwner, onLens, onPlay } = props;
  const found = (what: Found) => {
    if (!what) onPick(null);
    else if ('file' in what) onPick(what.file);
    else if (what.owner !== owner) onOwner(what.owner);
  };
  const hand = useHand(view, canvas, live ? found : undefined);
  const onFocus = (id: string, words: string) => {
    setFocused(id);
    setSpoken(words);
  };
  return (
    <div className="stage">
      <div ref={deep} className="deep" />
      <canvas
        ref={canvas}
        className="flat"
        tabIndex={live ? 0 : -1}
        role={live ? 'application' : 'img'}
        aria-label={live ? LIVE : 'A whole ball of yarn: a page before it is taken apart'}
        onKeyDown={
          live
            ? (event) => press(event, { marks, items, time, focused, onFocus, onPick, onPlay, onLens })
            : undefined
        }
        onBlur={() => setFocused(null)}
        {...hand}
      />
      <div ref={label} className="tag" aria-hidden="true" hidden>
        <b />
        <span />
      </div>
      <div className="hidden" aria-live="polite">
        {spoken}
      </div>
    </div>
  );
}

/** The name of a file goes along with its pin. It changes with every picture, so React stays out of it. */
function name(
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

function fit(view: View, canvas: HTMLCanvasElement, state: { phase: Phase; open: boolean }): void {
  const { width, height } = canvas.getBoundingClientRect();
  if (!width || !height) return;
  view.resize(roomFor(width, height, state.phase, state.open), Math.min(2, devicePixelRatio || 1));
}
