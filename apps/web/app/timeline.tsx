import { type Item, time as words } from '@himay/map';
import { memo, useMemo } from 'react';

const WIDE = 1000;
const LANES = 11;

type Props = {
  items: Item[];
  hot: Set<string> | null;
  length: number;
  time: number;
  playing: boolean;
  live: boolean;
  onSeek: (to: number) => void;
  onPlay: () => void;
};

export function Timeline({ items, hot, length, time, playing, live, onSeek, onPlay }: Props) {
  const share = length ? Math.min(1, time / length) * 100 : 0;
  return (
    <div className="time" data-glass="time">
      <button
        type="button"
        className="play"
        onClick={onPlay}
        disabled={live}
        aria-label={playing ? 'Pause' : 'Replay the load'}
      >
        <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true">
          <path d={playing ? 'M4 2.5h3v11H4zM9 2.5h3v11H9z' : 'M4 2.5v11l9-5.5z'} />
        </svg>
      </button>
      <div className="track" data-hot={hot !== null}>
        <div className="ahead">
          <Lanes items={items} hot={hot} length={length} />
        </div>
        <div className="past" style={{ clipPath: `inset(0 ${100 - share}% 0 0)` }}>
          <Lanes items={items} hot={hot} length={length} />
        </div>
        <input
          type="range"
          min={0}
          max={Math.max(1, Math.round(length))}
          step={10}
          value={Math.round(time)}
          disabled={live}
          aria-label="Moment in the load"
          aria-valuetext={words(time)}
          onChange={(event) => onSeek(Number(event.target.value))}
        />
        <p aria-hidden="true">Each line is one thing loading, from its start to its end</p>
      </div>
      <p className="now" aria-hidden="true">
        {words(time)}
        <span>{live ? 'so far' : time < length ? `of ${words(length)}` : 'in all'}</span>
      </p>
    </div>
  );
}

/** Every request as a line from its start to its end, packed into a few lanes. */
const Lanes = memo(function Lanes({ items, hot, length }: Pick<Props, 'items' | 'hot' | 'length'>) {
  const [plain, leak, chosen] = useMemo(() => {
    const paths = ['', '', ''];
    const free = new Array<number>(LANES).fill(-1);
    const rows = [...items].sort((a, b) => a.start - b.start);
    const lines = rows.map((item, at) => {
      const from = (item.start / Math.max(1, length)) * WIDE;
      const to = Math.max(from + 3, ((item.end ?? length) / Math.max(1, length)) * WIDE);
      const open = free.findIndex((until) => until < from);
      const lane = open < 0 ? at % LANES : open;
      free[lane] = to + 2;
      return { item, from, to, lane };
    });
    // A page with few requests gets thicker lines, in the middle of the bar.
    const used = lines.reduce((most, { lane }) => Math.max(most, lane + 1), 0);
    const high = 100 / Math.max(5, used);
    const top = (100 - used * high) / 2;
    for (const { item, from, to, lane } of lines) {
      const line = `M${from.toFixed(1)} ${(top + lane * high + high * 0.18).toFixed(1)}H${to.toFixed(1)}v${(high * 0.64).toFixed(1)}H${from.toFixed(1)}z`;
      const which = item.leak === 'confirmed' ? 1 : hot?.has(item.id) ? 2 : 0;
      paths[which] += line;
    }
    return paths;
  }, [items, hot, length]);
  return (
    <svg viewBox={`0 0 ${WIDE} 100`} preserveAspectRatio="none" aria-hidden="true">
      <path d={plain} />
      <path className="hot" d={chosen} />
      <path className="leak" d={leak} />
    </svg>
  );
});
