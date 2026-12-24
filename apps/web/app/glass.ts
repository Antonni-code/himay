import type { Pane, Rect } from '@himay/map';

/** Where an element will be once its own motion is over. */
const rect = (element: HTMLElement): Rect => {
  const { x, y, width, height } = element.getBoundingClientRect();
  const { offsetWidth: w, offsetHeight: h } = element;
  let [dx, dy] = [0, 0];
  for (const moving of new Set([element, element.closest('form') ?? element])) {
    const { transform } = getComputedStyle(moving);
    if (transform === 'none') continue;
    const { m41, m42 } = new DOMMatrixReadOnly(transform);
    dx += m41;
    dy += m42;
  }
  return { x: x + (width - w) / 2 - dx, y: y + (height - h) / 2 - dy, w, h };
};

/**
 * Tells the view where the panes of glass are. A pane that is new flows out of whatever was last pressed, because that
 * is what made it.
 */
export function watchGlass(app: HTMLElement, tell: (panes: Pane[]) => void): () => void {
  let from: Rect | undefined;
  let queued = 0;
  const collect = () => {
    queued = 0;
    const panes: Pane[] = [];
    for (const element of app.querySelectorAll<HTMLElement>('[data-glass]')) {
      const { x, y, w, h } = rect(element);
      if (!w || !h) continue;
      const round = Number.parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0;
      const accent = element.matches('.go:not(:disabled)') ? 1 : 0;
      panes.push({ id: element.dataset.glass as string, x, y, w, h, round, accent, from });
    }
    tell(panes);
  };
  const soon = () => {
    queued ||= requestAnimationFrame(collect);
  };
  const sizes = new ResizeObserver(soon);
  const watch = () => {
    sizes.disconnect();
    for (const element of app.querySelectorAll('[data-glass]')) sizes.observe(element);
    soon();
  };
  const pressed = ({ target, clientX, clientY, detail }: MouseEvent) => {
    const button = target instanceof Element ? target.closest('button') : null;
    const form = button?.closest('form');
    if (form) from = rect(form);
    else if (button) from = rect(button);
    else if (detail) from = { x: clientX - 18, y: clientY - 18, w: 36, h: 36 };
  };
  const changes = new MutationObserver(watch);
  changes.observe(app, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['data-phase', 'disabled'],
  });
  app.addEventListener('click', pressed, true);
  addEventListener('resize', soon);
  watch();
  return () => {
    changes.disconnect();
    sizes.disconnect();
    cancelAnimationFrame(queued);
    app.removeEventListener('click', pressed, true);
    removeEventListener('resize', soon);
  };
}

/** An element that changes place glides there with the glass under it. */
export function glide(element: HTMLElement, before: DOMRect): void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const now = element.getBoundingClientRect();
  const [dx, dy] = [before.left - now.left, before.top - now.top];
  if (Math.hypot(dx, dy) < 2) return;
  const easing = getComputedStyle(element).getPropertyValue('--flow');
  element.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], {
    duration: 560,
    easing,
  });
}
