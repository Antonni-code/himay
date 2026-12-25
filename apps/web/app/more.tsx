import { useEffect, useRef, useState } from 'react';

/** At the end of a panel that scrolls. Until someone has scrolled, an arrow says that there is more. */
export function More() {
  const end = useRef<HTMLSpanElement>(null);
  const [below, setBelow] = useState(false);
  useEffect(() => {
    const box = end.current?.closest('.panel, .sheet');
    if (!end.current || !box) return;
    const watch = new IntersectionObserver(([seen]) => setBelow(seen !== undefined && !seen.isIntersecting), {
      root: box,
    });
    watch.observe(end.current);
    const known = () => {
      watch.disconnect();
      setBelow(false);
    };
    box.addEventListener('scroll', known, { once: true, passive: true });
    return () => {
      watch.disconnect();
      box.removeEventListener('scroll', known);
    };
  }, []);
  const down = () => {
    const box = end.current?.closest('.panel, .sheet');
    const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
    box?.scrollBy({ top: box.clientHeight * 0.75, behavior });
  };
  return (
    <>
      <span ref={end} className="end" />
      <div className="more" data-below={below}>
        <button type="button" tabIndex={-1} aria-hidden="true" onClick={down}>
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M4.5 7.5 10 13l5.5-5.5" />
          </svg>
        </button>
      </div>
    </>
  );
}
