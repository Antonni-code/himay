import type { Report } from '@himay/schema';
import { useSyncExternalStore } from 'react';

/** The recorded scan of our own demo shop. It is a file, so it costs no scan. */
export const EXAMPLE = 'example';
export const reportAt = (id: string): string =>
  id === EXAMPLE ? '/example.json' : `/api/scans/${encodeURIComponent(id)}`;

type Earlier = { id: string; host: string; at: number };
const KEY = 'himay-scans';
const MOST = 12;
/** Reports are deleted after this. */
const KEPT = 30 * 86_400_000;

const read = (): string => {
  try {
    return localStorage.getItem(KEY) ?? '[]';
  } catch {
    return '[]';
  }
};
const parse = (text: string): Earlier[] => {
  try {
    const list = JSON.parse(text) as Earlier[];
    return list.filter(({ id, host, at }) => id && host && Date.now() - at < KEPT);
  } catch {
    return [];
  }
};
const write = (list: Earlier[]) => {
  try {
    if (list.length) localStorage.setItem(KEY, JSON.stringify(list));
    else localStorage.removeItem(KEY);
  } catch {
    // Without storage there are no earlier scans.
  }
  dispatchEvent(new Event(KEY));
};

/** Only the name of the site is kept, and only on this device. */
export function keep(report: Report, host: string): void {
  if (report.id === EXAMPLE || report.status === 'failed') return;
  const rest = parse(read()).filter(({ id }) => id !== report.id);
  write([{ id: report.id, host, at: Date.parse(report.scannedAt) }, ...rest].slice(0, MOST));
}
export const forget = (id?: string): void => write(id ? parse(read()).filter((one) => one.id !== id) : []);

const subscribe = (tell: () => void) => {
  addEventListener(KEY, tell);
  addEventListener('storage', tell);
  return () => {
    removeEventListener(KEY, tell);
    removeEventListener('storage', tell);
  };
};
export function useEarlier(): Earlier[] {
  return parse(useSyncExternalStore(subscribe, read, () => '[]'));
}

const PARTS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['day', 86_400_000],
  ['hour', 3_600_000],
  ['minute', 60_000],
];
/** "2 hours ago". */
export function ago(at: number, now = Date.now()): string {
  const words = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  const passed = now - at;
  const [unit, size] = PARTS.find(([, long]) => passed >= long) ?? ['minute', Number.POSITIVE_INFINITY];
  return size === Number.POSITIVE_INFINITY ? 'just now' : words.format(-Math.floor(passed / size), unit);
}
