import type { Away, Pane, Rect } from '@himay/map';

/** Where an element will be once its own motion is over. */
const rect = (element: HTMLElement): Rect => {
  const { x, y, width, height } = element.getBoundingClientRect();
  const { offsetWidth: w, offsetHeight: h } = element;
  const { transform } = getComputedStyle(element);
  const { m41, m42 } = new DOMMatrixReadOnly(transform === 'none' ? '' : transform);
  return { x: x + (width - w) / 2 - m41, y: y + (height - h) / 2 - m42, w, h };
};

/**
 * Tells the view where the panes of glass are. A pane that is new flows out of whatever was last pressed, because that
 * is what made it.
 */
export function watchGlass(app: HTMLElement, tell: (panes: Pane[]) => void): () => void {
  let from: Rect | undefined;
  /** A pane under a finger gives way a little. */
  let held: Element | null = null;
  let queued = 0;
  const collect = () => {
    queued = 0;
    const panes: Pane[] = [];
    for (const element of app.querySelectorAll<HTMLElement>('[data-glass]')) {
      const { x, y, w, h } = rect(element);
      if (!w || !h) continue;
      const round = Number.parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0;
      const accent = element.matches('.go:not(:disabled)') ? 1 : 0;
      const give = element === held ? 3 : 0;
      const place = { x: x + give, y: y + give, w: w - give * 2, h: h - give * 2 };
      panes.push({ id: element.dataset.glass as string, ...place, round, accent, from });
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
  const press = ({ target }: PointerEvent) => {
    held = target instanceof Element ? target.closest('button[data-glass]:not(:disabled)') : null;
    if (held) soon();
  };
  const release = () => {
    if (held) soon();
    held = null;
  };
  app.addEventListener('click', pressed, true);
  app.addEventListener('pointerdown', press);
  addEventListener('pointerup', release);
  addEventListener('pointercancel', release);
  addEventListener('resize', soon);
  watch();
  return () => {
    changes.disconnect();
    sizes.disconnect();
    cancelAnimationFrame(queued);
    app.removeEventListener('click', pressed, true);
    app.removeEventListener('pointerdown', press);
    removeEventListener('pointerup', release);
    removeEventListener('pointercancel', release);
    removeEventListener('resize', soon);
  };
}

/** Puts the words of the address on the glass that carries them. The field holds on to its left, the button to its middle. */
export function carry(app: HTMLElement, away: Map<string, Away>): void {
  for (const pane of app.querySelectorAll<HTMLElement>('form [data-glass]')) {
    const way = away.get(pane.dataset.glass as string);
    const [x, y] = (pane.matches('button') ? way?.middle : way?.corner) ?? [0, 0];
    const next = way ? `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)` : '';
    if (pane.style.transform !== next) pane.style.transform = next;
  }
}

/** An element that changes place starts from where it was. `drawn` when the view moves it on from there. */
export function glide(element: HTMLElement, before: DOMRect, drawn: boolean): void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const now = element.getBoundingClientRect();
  const [dx, dy] = [before.left - now.left, before.top - now.top];
  if (Math.hypot(dx, dy) < 2) return;
  const transform = `translate(${dx}px, ${dy}px)`;
  if (drawn) element.style.transform = transform;
  else {
    const easing = getComputedStyle(element).getPropertyValue('--flow');
    element.animate([{ transform }, { transform: 'none' }], { duration: 560, easing });
  }
}
