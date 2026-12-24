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
    const who = await hash(`${this.#keep(this.#book()).salt}${visit.ip}`);
    const book = this.#book();
    const turn = takeTurn(book, { id: visit.id, who, target: visit.target }, Date.now());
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

export async function hash(text: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
