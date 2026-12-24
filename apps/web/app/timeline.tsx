import { type Item, time as words } from '@himay/map';
import { memo, useMemo } from 'react';

const BARS = 160;

type Props = {
  items: Item[];
  length: number;
  time: number;
  playing: boolean;
  live: boolean;
  onSeek: (to: number) => void;
  onPlay: () => void;
};

export function Timeline({ items, length, time, playing, live, onSeek, onPlay }: Props) {
  const share = length ? Math.min(1, time / length) * 100 : 0;
  return (
    <div className="time">
      <button
        type="button"
        className="play"
        onClick={onPlay}
        disabled={live}
        aria-label={playing ? 'Pause' : 'Replay the load'}
      >
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
          <path d={playing ? 'M4 2.5h3v11H4zM9 2.5h3v11H9z' : 'M4 2.5v11l9-5.5z'} />
        </svg>
      </button>
      <div className="track">
        <Bars items={items} length={length} />
        <div className="ahead" style={{ left: `${share}%` }} />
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
      </div>
      <span className="now" aria-hidden="true">
        {words(time)}
      </span>
    </div>
  );
}

/** How many requests were open at each moment, with a red line where personal data left. */
const Bars = memo(function Bars({ items, length }: Pick<Props, 'items' | 'length'>) {
  const path = useMemo(() => {
    const open = new Array<number>(BARS).fill(0);
    const slot = (at: number) => Math.min(BARS - 1, Math.floor((at / Math.max(1, length)) * BARS));
    for (const { start, end } of items)
      for (let at = slot(start); at <= slot(end ?? length); at++) open[at] = (open[at] ?? 0) + 1;
    const most = Math.max(1, ...open);
    return open
      .map((many, at) => (many ? `M${at} 40v${-Math.max(1, (many / most) * 32)}h.72V40z` : ''))
      .join('');
  }, [items, length]);
  const leaks = items.filter(({ leak }) => leak === 'confirmed');
  return (
    <svg viewBox={`0 0 ${BARS} 44`} preserveAspectRatio="none" aria-hidden="true">
      <path d={path} />
      {leaks.map(({ id, start }) => (
        <rect
          key={id}
          className="leak"
          x={(start / Math.max(1, length)) * BARS}
          y="3"
          width=".4"
          height="37"
        />
      ))}
    </svg>
  );
});
