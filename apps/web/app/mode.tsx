'use client';
import { useEffect, useState } from 'react';

const KEY = 'himay-look';
/** Runs before the first picture, so nothing flashes. */
export const EARLY = `try{const l=localStorage.getItem('${KEY}');if(l==='light'||l==='dark')document.documentElement.dataset.look=l}catch{}`;

const device = () => (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
const chosen = () => document.documentElement.dataset.look;

/** Light or dark. It follows the device until someone presses it, and again once both say the same. */
export function Mode() {
  const [look, setLook] = useState<string>();
  useEffect(() => {
    const dark = matchMedia('(prefers-color-scheme: dark)');
    const read = () => setLook(chosen() ?? device());
    read();
    dark.addEventListener('change', read);
    return () => dark.removeEventListener('change', read);
  }, []);
  // The bar around the page takes its colour too.
  useEffect(() => {
    if (!look) return;
    const { backgroundColor } = getComputedStyle(document.body);
    for (const bar of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]'))
      bar.content = backgroundColor;
  }, [look]);
  const next = look === 'dark' ? 'light' : 'dark';

  const turn = (button: HTMLElement) => {
    const change = () => {
      const { dataset } = document.documentElement;
      if (next === device()) delete dataset.look;
      else dataset.look = next;
      try {
        if (dataset.look) localStorage.setItem(KEY, dataset.look);
        else localStorage.removeItem(KEY);
      } catch {
        // Without storage it lasts until the page is closed.
      }
      dispatchEvent(new Event('look'));
      setLook(next);
    };
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (calm || !document.startViewTransition) return change();
    // The new light spreads from the button.
    const { x, y, width, height } = button.getBoundingClientRect();
    const [cx, cy] = [x + width / 2, y + height / 2];
    const far = Math.hypot(Math.max(cx, innerWidth - cx), Math.max(cy, innerHeight - cy));
    void document
      .startViewTransition(change)
      .ready.then(() =>
        document.documentElement.animate(
          { clipPath: [`circle(0 at ${cx}px ${cy}px)`, `circle(${far}px at ${cx}px ${cy}px)`] },
          { duration: 560, easing: 'cubic-bezier(.3,0,.1,1)', pseudoElement: '::view-transition-new(root)' },
        ),
      )
      .catch(() => undefined);
  };

  return (
    <button
      type="button"
      className="mode glass"
      data-glass="mode"
      data-look={look}
      aria-label={`Switch to ${next}`}
      title={`Switch to ${next}`}
      onClick={({ currentTarget }) => turn(currentTarget)}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <mask id="himay-moon">
          <path fill="#fff" d="M0 0h24v24H0z" />
          <circle className="bite" cx="17.5" cy="7" r="6.5" />
        </mask>
        <circle className="disc" cx="12" cy="12" r="7.5" mask="url(#himay-moon)" />
        <path
          className="rays"
          d="M12 1.5v2.5M12 20v2.5M1.5 12H4M20 12h2.5M4.6 4.6l1.7 1.7M17.7 17.7l1.7 1.7M4.6 19.4l1.7-1.7M17.7 6.3l1.7-1.7"
        />
      </svg>
    </button>
  );
}
