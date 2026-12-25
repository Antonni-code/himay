import { DurableObject } from 'cloudflare:workers';
import { type Book, leave, type Refusal, takeTurn, today } from './turns.ts';

/** One for all visitors: it hands out the day's browser minutes and keeps the turns. */
export class Door extends DurableObject<Env> {
  async enter(visit: {
    id: string;
    ip: string;
    target: string;
  }): Promise<{ starts: number } | { refused: Refusal }> {
    // Hashing waits, so the book is opened again after it: nothing may come between reading and writing.
    const { salt } = this.#keep(this.#book());
    const { id, ip, target } = visit;
    const [who, line] = await Promise.all([hash(`${salt}${ip}`), hash(`${salt}${lineOf(ip)}`)]);
    const book = this.#book();
    const turn = takeTurn(book, { id, who, line, target }, Date.now());
    this.#keep(book);
    return turn;
  }

  leave(id: string, seconds: number): void {
    const book = this.#book();
    leave(book, id, seconds);
    this.#keep(book);
  }

  #book(): Book {
    return today(this.ctx.storage.kv.get<Book>('book'), Date.now(), crypto.randomUUID());
  }

  #keep(book: Book): Book {
    this.ctx.storage.kv.put('book', book);
    return book;
  }
}

/** Some providers give one customer 65,536 of the networks that a home has one of. The day's share counts them as one. */
export const lineOf = (ip: string): string => (ip.includes(':') ? ip.split(':').slice(0, 3).join(':') : ip);

export async function hash(text: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
