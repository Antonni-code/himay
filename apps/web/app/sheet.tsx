import { type ReactNode, useEffect, useRef } from 'react';

type Props = { label: string; nested: boolean; onBack: () => void; children: ReactNode };

/** The panel that opens beside the map. It takes the keyboard when it opens, and gives it back when it closes. */
export function Sheet({ label, nested, onBack, children }: Props) {
  const sheet = useRef<HTMLElement>(null);
  useEffect(() => sheet.current?.focus({ preventScroll: true }), []);
  return (
    <aside ref={sheet} className="sheet" data-glass="sheet" tabIndex={-1} aria-label={label}>
      <button type="button" className="close" onClick={onBack}>
        {nested ? 'Back to the finding' : 'Close'}
      </button>
      {children}
    </aside>
  );
}
