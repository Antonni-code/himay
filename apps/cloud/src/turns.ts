import { BETWEEN_MS, DAY_S, PATIENCE_MS, PER_MINUTE, SCAN_S } from './limits.ts';

export type Refusal = 'too-many' | 'one-at-a-time' | 'busy' | 'spent';
type Turn = { id: string; who: string; target: string; starts: number; ends: number };
export type Book = {
  day: string;
  salt: string;
  /** Browser time used up today. */
  seconds: number;
  /** When the last browser was started. */
  last: number;
  turns: Turn[];
  asks: { who: string; at: number }[];
};

/** The book as it stands now. Yesterday's salt is thrown away, and with it the only way to tell who came by. */
export function today(kept: Book | undefined, now: number, salt: string): Book {
  const day = new Date(now).toISOString().slice(0, 10);
  const turns = kept?.turns.filter(({ ends }) => ends > now) ?? [];
  if (kept?.day !== day) return { day, salt, seconds: 0, last: kept?.last ?? 0, turns, asks: [] };
  // A scan that never said goodbye is counted in full.
  const lost = kept.turns.length - turns.length;
  const asks = kept.asks.filter(({ at }) => at > now - 60_000);
  return { ...kept, seconds: kept.seconds + lost * SCAN_S, turns, asks };
}

/** Gives a visitor the next free moment and writes it down, or says why not. */
export function takeTurn(
  book: Book,
  visit: { id: string; who: string; target: string },
  now: number,
): { starts: number } | { refused: Refusal } {
  const { who, target } = visit;
  if (book.turns.some((turn) => turn.who === who)) return { refused: 'one-at-a-time' };
  if (book.asks.filter((ask) => ask.who === who).length >= PER_MINUTE) return { refused: 'too-many' };
  if (book.seconds + (book.turns.length + 1) * SCAN_S > DAY_S) return { refused: 'spent' };
  // One visit to a site at a time, whoever asks for it.
  const sameSite = book.turns.filter((turn) => turn.target === target).map(({ ends }) => ends);
  const starts = Math.max(now, book.last + BETWEEN_MS, ...sameSite);
  if (starts - now > PATIENCE_MS) return { refused: 'busy' };
  book.turns.push({ ...visit, starts, ends: starts + SCAN_S * 1000 + 5000 });
  book.asks.push({ who, at: now });
  book.last = starts;
  return { starts };
}

/** The scan is over and its browser is closed. */
export function leave(book: Book, id: string, seconds: number): void {
  book.turns = book.turns.filter((turn) => turn.id !== id);
  book.seconds += seconds;
}
