import type { Message } from '../../worker/src/sessions.ts';
import { type BrowserCookie, type Tab, userAgent, VIEWPORT } from '../../worker/src/tab.ts';
import { createLine, type Line } from './cdp.ts';
import type { Ledger } from './gate.ts';
import { GUARDRAILS, LOOK_AT, mayOpen } from './limits.ts';

const NO_SERVICE_WORKERS = `if (navigator.serviceWorker) navigator.serviceWorker.register = () => Promise.reject(new Error('blocked'))`;

const BROWSERS = 'https://browser.run/v1/devtools/browser';

/**
 * Borrows a browser of Cloudflare's. Whoever uses it gives it back, and a failure does so too: an open one eats the
 * day's minutes. This asks the way Cloudflare's own Puppeteer does, because the local simulator does not know `launch()` yet.
 */
export async function withBrowser<T>(
  browsers: BrowserRun,
  use: (line: Line, giveBack: () => Promise<void>) => Promise<T>,
): Promise<T> {
  const answer = await browsers.fetch(`${BROWSERS}?keep_alive=10000`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ guardrails: GUARDRAILS }),
  });
  // Rules that Cloudflare does not accept end here, before there is a browser.
  if (!answer.ok) throw new Error(`no browser: ${answer.status}`);
  const { sessionId } = await answer.json<{ sessionId: string }>();
  const giveBack = async () => {
    const closed = await browsers.fetch(`${BROWSERS}/${sessionId}`, { method: 'DELETE' }).catch(() => null);
    if (!closed?.ok) console.error(`a browser was not closed: ${closed?.status}`);
  };
  try {
    const { webSocket } = await browsers.fetch(`${BROWSERS}/${sessionId}`, {
      headers: { upgrade: 'websocket' },
    });
    if (!webSocket) throw new Error('no line to the browser');
    webSocket.accept();
    return await use(createLine(webSocket), giveBack);
  } catch (error) {
    await giveBack();
    throw error;
  }
}

export const openCloudTab = (browsers: BrowserRun, leadsOut: Ledger['leadsOut']): Promise<Tab> =>
  withBrowser(browsers, (line, giveBack) => prepare(line, giveBack, leadsOut));

async function prepare(
  line: Line,
  giveBack: () => Promise<void>,
  leadsOut: Ledger['leadsOut'],
): Promise<Tab> {
  const { root } = line;
  const version = String((await root.send('Browser.getVersion')).product).replace(/^.*\//, '');
  const { browserContextId } = await root.send('Target.createBrowserContext');
  await root.send('Browser.setDownloadBehavior', { behavior: 'deny', browserContextId });
  const { targetId } = await root.send('Target.createTarget', { url: 'about:blank', browserContextId });
  const { sessionId } = await root.send('Target.attachToTarget', { targetId, flatten: true });
  const session = line.page(sessionId);
  let crashed = false;
  const lose = () => {
    crashed = true;
  };
  root.on('Target.targetCreated', ({ targetInfo }: Message) => {
    if (
      targetInfo.type === 'page' &&
      targetInfo.browserContextId === browserContextId &&
      targetInfo.targetId !== targetId
    )
      void root.send('Target.closeTarget', { targetId: targetInfo.targetId }).catch(() => {});
  });
  root.on('Target.targetCrashed', (params) => params.targetId === targetId && lose());
  root.on('Target.targetDestroyed', (params) => params.targetId === targetId && lose());
  session.on('Inspector.targetCrashed', lose);
  session.on('Page.javascriptDialogOpening', () => {
    void session.send('Page.handleJavaScriptDialog', { accept: false }).catch(() => {});
  });
  root.on('Fetch.requestPaused', async ({ requestId, request, resourceType, frameId }: Message) => {
    const { hostname } = new URL(request.url);
    const fine =
      mayOpen(request.url) &&
      (resourceType !== 'Document' || (await leadsOut(hostname.replace(/\.$/, ''), frameId === targetId)));
    const [method, more] = fine
      ? ['Fetch.continueRequest', {}]
      : ['Fetch.failRequest', { errorReason: 'BlockedByClient' }];
    await root.send(method, { requestId, ...more }).catch(() => {});
  });
  await Promise.all([
    // On the browser and not on the page, so workers and popups cannot get around it.
    root.send('Fetch.enable', { patterns: LOOK_AT }),
    root.send('Target.setDiscoverTargets', { discover: true }),
    session.send('Page.enable'),
    session.send('Page.addScriptToEvaluateOnNewDocument', { source: NO_SERVICE_WORKERS }),
    session.send('Emulation.setUserAgentOverride', { userAgent: userAgent(version) }),
    session.send('Emulation.setDeviceMetricsOverride', { ...VIEWPORT, deviceScaleFactor: 1, mobile: false }),
  ]);
  return {
    version,
    session,
    open: async (url) => {
      const { errorText } = await session.send('Page.navigate', { url });
      if (errorText) throw new Error(errorText);
    },
    cookies: async () => {
      const { cookies } = await root.send('Storage.getCookies', { browserContextId });
      return cookies.map((cookie: Message) => ({
        ...(cookie as BrowserCookie),
        expires: cookie.session ? -1 : cookie.expires,
        sameSite: cookie.sameSite ?? 'Lax',
      }));
    },
    lost: () => crashed || line.closed(),
    close: async () => {
      line.close();
      await giveBack();
    },
  };
}
