import type { Cookie, Picture, StorageItem, Vitals } from '@himay/schema';
import type { BrowserContext } from 'playwright-core';
import { maskText } from './mask.ts';
import { siteOf } from './owner.ts';
import type { Recorder } from './recorder.ts';
import type { Message, Send } from './sessions.ts';

/** Runs in a world of its own, so the page can neither see it nor lie to it. Reads what the browser kept. */
const PROBE = `new Promise((done) => {
  const got = { paint: [], 'largest-contentful-paint': [], 'layout-shift': [], longtask: [] };
  for (const type of Object.keys(got)) {
    try { new PerformanceObserver((list) => got[type].push(...list.getEntries())).observe({ type, buffered: true }); } catch {}
  }
  setTimeout(() => {
    const [nav] = performance.getEntriesByType('navigation');
    const fcp = got.paint.find((entry) => entry.name === 'first-contentful-paint')?.startTime ?? null;
    const lcp = got['largest-contentful-paint'].at(-1);
    let worst = 0, sum = 0, first = 0, last = 0;
    for (const shift of got['layout-shift']) {
      if (shift.hadRecentInput) continue;
      if (shift.startTime - last > 1000 || shift.startTime - first > 5000) { sum = 0; first = shift.startTime; }
      sum += shift.value; last = shift.startTime; worst = Math.max(worst, sum);
    }
    const tbt = got.longtask.filter((task) => fcp !== null && task.startTime + task.duration > fcp)
      .reduce((total, task) => total + Math.max(0, task.duration - 50), 0);
    const items = [];
    for (const [area, store] of [['local', () => localStorage], ['session', () => sessionStorage]]) {
      try { for (const [name, value] of Object.entries(store()).slice(0, 200)) items.push([area, name, value.length]); } catch {}
    }
    const pictures = [...document.images].slice(0, 300).map((image) => {
      const box = image.getBoundingClientRect();
      return { url: image.currentSrc, natural: [image.naturalWidth, image.naturalHeight], shown: [box.width, box.height],
        lazy: image.loading === 'lazy', priority: image.fetchPriority, first: box.width > 0 && box.top < innerHeight && box.bottom > 0 && box.left < innerWidth && box.right > 0 };
    });
    done(JSON.stringify({
      ttfb: nav?.responseStart || null, fcp, lcp: lcp?.startTime ?? null, lcpUrl: lcp?.url || null,
      cls: worst, tbt, domReady: nav?.domContentLoadedEventEnd || null, load: nav?.loadEventEnd || null, items, pictures,
    }));
  }, 50);
})`;

const inTime = <T>(work: Promise<T>, ms: number): Promise<T | null> =>
  Promise.race([work.catch(() => null), new Promise<null>((done) => setTimeout(done, ms, null))]);

const round = (value: number | null): number | null => (value === null ? null : Math.round(value * 10) / 10);

export async function measure(
  send: Send,
  recorder: Recorder,
): Promise<{ vitals: Vitals | null; storage: StorageItem[]; pictures: Picture[] }> {
  const probe = async (): Promise<Message> => {
    const { frameTree } = await send('Page.getFrameTree');
    const { executionContextId } = await send('Page.createIsolatedWorld', {
      frameId: frameTree.frame.id,
      worldName: 'himay',
    });
    const { result } = await send('Runtime.evaluate', {
      expression: PROBE,
      contextId: executionContextId,
      awaitPromise: true,
      returnByValue: true,
    });
    return JSON.parse(result.value);
  };
  // A page whose main thread never rests cannot answer. That costs the vitals, not the scan.
  const got = await inTime(probe(), 1500);
  if (!got) return { vitals: null, storage: [], pictures: [] };
  const { items, pictures, lcpUrl, ...vitals } = got;
  return {
    vitals: {
      ttfb: round(vitals.ttfb),
      fcp: round(vitals.fcp),
      lcp: round(vitals.lcp),
      lcpRequest: lcpUrl ? recorder.idFor(lcpUrl) : null,
      cls: Math.round(vitals.cls * 10_000) / 10_000,
      tbt: round(vitals.tbt),
      domReady: round(vitals.domReady),
      load: round(vitals.load),
    },
    storage: items.map(([area, name, length]: [StorageItem['area'], string, number]) => ({
      area,
      name: maskText(name, 120),
      length,
    })),
    pictures: pictures.flatMap(({ url, natural, shown, lazy, priority, first }: Message) => {
      const request = recorder.idFor(url);
      if (!request) return [];
      return [
        {
          request,
          natural: natural.map(Math.round),
          shown: shown.map(Math.round),
          lazy,
          priority: priority === 'high' || priority === 'low' ? priority : 'auto',
          first,
        },
      ];
    }),
  };
}

export async function readCookies(context: BrowserContext, site: string): Promise<Cookie[]> {
  const cookies = (await inTime(context.cookies(), 1500)) ?? [];
  const now = Date.now() / 1000;
  return cookies.slice(0, 500).map((cookie) => ({
    name: maskText(cookie.name, 120),
    domain: cookie.domain,
    length: cookie.value.length,
    session: cookie.expires < 0,
    days: cookie.expires < 0 ? null : Math.round((cookie.expires - now) / 8640) / 10,
    secure: cookie.secure,
    httpOnly: cookie.httpOnly,
    sameSite: cookie.sameSite,
    thirdParty: siteOf(cookie.domain.replace(/^\./, '')) !== site,
  }));
}
