import { chromium } from 'playwright-core';
import type { Session } from './sessions.ts';
import { type Tab, userAgent, VIEWPORT } from './tab.ts';

/** A tab in a browser that is already waiting somewhere on our own network. */
export async function openTab(endpoint: string): Promise<Tab> {
  const browser = await chromium.connectOverCDP(endpoint, { timeout: 8000 });
  let lost = false;
  const lose = () => {
    lost = true;
  };
  browser.once('disconnected', lose);
  try {
    const version = browser.version();
    const context = await browser.newContext({
      viewport: VIEWPORT,
      acceptDownloads: false,
      serviceWorkers: 'block',
      userAgent: userAgent(version),
    });
    const page = await context.newPage();
    context.on('page', (popup) => void popup.close().catch(() => {}));
    // A page can eat its own memory limit without taking the whole browser with it.
    page.once('crash', lose);
    page.on('dialog', (dialog) => void dialog.dismiss().catch(() => {}));
    return {
      version,
      session: (await context.newCDPSession(page)) as unknown as Session,
      open: (url, timeout) => page.goto(url, { waitUntil: 'commit', timeout }),
      cookies: () => context.cookies(),
      lost: () => lost,
      // A busy page can hold this up until the scan counts as broken. Its container ends by itself, so nobody waits.
      close: () =>
        Promise.race([browser.close().catch(() => {}), new Promise<void>((done) => setTimeout(done, 1000))]),
    };
  } catch (error) {
    await browser.close().catch(() => {});
    throw error;
  }
}
