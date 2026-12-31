import { type ReactNode, useEffect, useRef } from 'react';
import { More } from './more.tsx';

type Props = {
  label: string;
  /** Where the arrow leads. Null when it closes. */
  back: string | null;
  onBack: () => void;
  children: ReactNode;
};

/** The card that opens beside the table. It takes the keyboard when it opens, and gives it back when it closes. */
export function Sheet({ label, back, onBack, children }: Props) {
  const sheet = useRef<HTMLElement>(null);
  useEffect(() => sheet.current?.focus({ preventScroll: true }), []);
  return (
    <aside ref={sheet} className="sheet glass" data-glass="sheet" tabIndex={-1} aria-label={label}>
      <div className="roll">
        <button
          type="button"
          className={back ? 'back' : 'close'}
          aria-label={back ? undefined : 'Close'}
          onClick={onBack}
        >
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d={back ? 'M12.5 4 6.5 10l6 6' : 'M5 5l10 10M15 5 5 15'} />
          </svg>
          {back}
        </button>
        {children}
        <More />
      </div>
    </aside>
  );
}
