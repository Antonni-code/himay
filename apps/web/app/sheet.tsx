import { type ReactNode, useEffect, useRef } from 'react';
import { More } from './more.tsx';

type Props = { label: string; nested: boolean; onBack: () => void; children: ReactNode };

/** The panel that opens beside the map. It takes the keyboard when it opens, and gives it back when it closes. */
export function Sheet({ label, nested, onBack, children }: Props) {
  const sheet = useRef<HTMLElement>(null);
  useEffect(() => sheet.current?.focus({ preventScroll: true }), []);
  return (
    <aside ref={sheet} className="sheet" data-glass="sheet" tabIndex={-1} aria-label={label}>
      <button
        type="button"
        className={nested ? 'back' : 'close'}
        aria-label={nested ? undefined : 'Close'}
        onClick={onBack}
      >
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path d={nested ? 'M12.5 4 6.5 10l6 6' : 'M5 5l10 10M15 5 5 15'} />
        </svg>
        {nested && 'Back to the finding'}
      </button>
      {children}
      <More />
    </aside>
  );
}
