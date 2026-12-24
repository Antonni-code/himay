import type { Session } from './sessions.ts';

export const VIEWPORT = { width: 1366, height: 850 };
/** An ordinary browser, plus our name, so a site's owner can see who came by. */
export const userAgent = (version: string): string =>
  `Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${version.split('.')[0]}.0.0.0 Safari/537.36 Himay/0.1`;

export type BrowserCookie = {
  name: string;
  value: string;
  domain: string;
  /** Seconds since 1970, or below zero for a cookie that ends with the visit. */
  expires: number;
  secure: boolean;
  httpOnly: boolean;
  sameSite: 'Strict' | 'Lax' | 'None';
};

/** One clean tab: no downloads, popups, dialogs or service workers. Where it runs is its maker's business. */
export type Tab = {
  version: string;
  session: Session;
  /** Fails with Chromium's own reason, such as net::ERR_FAILED. */
  open: (url: string, timeoutMs: number) => Promise<unknown>;
  cookies: () => Promise<BrowserCookie[]>;
  /** The page or the browser died. */
  lost: () => boolean;
  close: () => Promise<void>;
};
