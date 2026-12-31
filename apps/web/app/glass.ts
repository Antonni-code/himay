import type { Edges, Pane, Rect } from '@himay/map';

/** Where an element will be once its own motion is over. */
const rect = (element: HTMLElement): Rect => {
  const { x, y, width, height } = element.getBoundingClientRect();
  const { offsetWidth: w, offsetHeight: h } = element;
  const { transform } = getComputedStyle(element);
  const { m41, m42 } = new DOMMatrixReadOnly(transform === 'none' ? '' : transform);
  return { x: x + (width - w) / 2 - m41, y: y + (height - h) / 2 - m42, w, h };
};
/** Bars with one bold word on them are clearer than a card full of text. */
const FROST: Record<string, number> = { panel: 0.75, sheet: 0.75, list: 1, time: 0.7 };

/**
 * Tells the view where the glass lies. A pane that is new flows out of whatever was pressed last, because that is what
 * made it: a button, or a ball of yarn.
 */
export function watchGlass(app: HTMLElement, tell: (panes: Pane[]) => void): () => void {
  let from: Rect | undefined;
  /** What lies under a finger gives way a little. */
  let held: Element | null = null;
  let queued = 0;
  /** The name of Himay was already there: glass forms around it. What hangs from the address field runs out of that. */
  const source = (id: string, panes: Pane[]) => {
    if (id === 'header') return undefined;
    return id.startsWith('way') ? panes.find((pane) => pane.id === 'field') : from;
  };
  const collect = () => {
    queued = 0;
    const panes: Pane[] = [];
    for (const element of app.querySelectorAll<HTMLElement>('[data-glass]')) {
      const { x, y, w, h } = rect(element);
      if (!w || !h) continue;
      const id = element.dataset.glass as string;
      const round = Number.parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0;
      const give = element === held ? 2.5 : 0;
      const place = { x: x + give, y: y + give, w: w - give * 2, h: h - give * 2 };
      const dyed = element.matches('.go:not(:disabled)');
      panes.push({ id, ...place, round, dyed, frost: FROST[id] ?? 0.36, from: source(id, panes) });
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
    const button = target instanceof Element ? target.closest('button, form') : null;
    const made = button?.closest<HTMLElement>('form, .lens') ?? button;
    if (made) from = rect(made as HTMLElement);
    else if (detail) from = { x: clientX - 30, y: clientY - 30, w: 60, h: 60 };
  };
  const changes = new MutationObserver(watch);
  changes.observe(app, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['data-phase', 'data-glass', 'data-list', 'data-open', 'disabled'],
  });
  const press = ({ target }: PointerEvent) => {
    held = target instanceof Element ? target.closest('[data-glass]:is(button, a)') : null;
    if (held) soon();
  };
  const release = () => {
    if (held) soon();
    held = null;
  };
  const stop = new AbortController();
  const { signal } = stop;
  app.addEventListener('click', pressed, { capture: true, signal });
  app.addEventListener('pointerdown', press, { signal });
  addEventListener('pointerup', release, { signal });
  addEventListener('pointercancel', release, { signal });
  addEventListener('resize', soon, { signal });
  watch();
  return () => {
    stop.abort();
    changes.disconnect();
    sizes.disconnect();
    cancelAnimationFrame(queued);
  };
}

/** The light in the glass follows a hand wherever it is, and it is felt where that presses. */
export function light(
  app: HTMLElement,
  signal: AbortSignal,
  tell: (at: { x: number; y: number } | null, pressed: boolean) => void,
): void {
  const at = ({ clientX: x, clientY: y }: PointerEvent) => ({ x, y });
  const quiet = { signal, passive: true };
  addEventListener('pointermove', (event) => tell(at(event), false), quiet);
  document.documentElement.addEventListener('pointerleave', () => tell(null, false), quiet);
  app.addEventListener(
    'pointerdown',
    (event) => event.target instanceof Element && event.target.closest('.glass') && tell(at(event), true),
    quiet,
  );
}

/** What moves along with which edges of its glass. */
const RIDES: [pane: string, part: string, across: 0 | 2, down: 'top' | 'middle'][] = [
  ['field', 'input', 0, 'middle'],
  ['go', 'span', 2, 'middle'],
  ['panel', '.roll', 0, 'top'],
  ['sheet', '.roll', 0, 'top'],
  ['list', '.roll', 0, 'top'],
];

/** A card's words cannot be read before it is nearer than this to its place, or they would lie over other words. */
const NEAR = 90;

/** Words travel on the glass that carries them, as long as that is on its way. */
export function carry(app: HTMLElement, away: Map<string, Edges>): void {
  for (const [pane, part, across, down] of RIDES) {
    const words = app.querySelector<HTMLElement>(`[data-glass="${pane}"] > ${part}`);
    if (!words) continue;
    const edges = away.get(pane) ?? [0, 0, 0, 0];
    const y = down === 'top' ? edges[1] : (edges[1] + edges[3]) / 2;
    const x = edges[across];
    const next = x || y ? `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)` : '';
    if (words.style.transform !== next) words.style.transform = next;
    if (down === 'middle') continue;
    const far = Math.max(Math.abs(x), Math.abs(y)) / NEAR;
    const shown = far ? Math.max(0, 1 - far).toFixed(2) : '';
    if (words.style.opacity !== shown) words.style.opacity = shown;
  }
}
