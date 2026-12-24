import type { Socket } from 'node:net';
import type { Resolve, Target } from './resolve.ts';

export type Contact = {
  host: string;
  port: number;
  alias: string | null;
  bytes: number;
  refused: string | null;
  answered: boolean;
};
export type GateOptions = { client: string; maxBytes: number; ttlMs: number };

/** One open scan. A browser with no gate gets nothing, so a stray browser cannot reach the internet. */
export class Gate {
  bytes = 0;
  overLimit = false;
  readonly contacts = new Map<string, Contact>();
  readonly #pinned = new Map<string, Promise<Target>>();
  readonly #sockets = new Set<Socket>();
  readonly #max: number;

  constructor(maxBytes: number) {
    this.#max = maxBytes;
  }

  /** The first answer for a name is kept for the whole scan, so it cannot change between requests. */
  resolve(host: string, resolve: Resolve): Promise<Target> {
    let target = this.#pinned.get(host);
    if (!target) {
      target = resolve(host);
      this.#pinned.set(host, target);
    }
    return target;
  }

  contact(host: string, port: number): Contact {
    const key = `${host}:${port}`;
    let entry = this.contacts.get(key);
    if (!entry && this.contacts.size >= 2000)
      return { host, port, alias: null, bytes: 0, refused: null, answered: false };
    if (!entry) {
      entry = { host, port, alias: null, bytes: 0, refused: null, answered: false };
      this.contacts.set(key, entry);
    }
    return entry;
  }

  track(socket: Socket): void {
    this.#sockets.add(socket);
    socket.once('close', () => this.#sockets.delete(socket));
  }

  /** Returns false, and cuts every connection, once the scan has used its allowance. */
  count(entry: Contact, bytes: number): boolean {
    entry.answered = true;
    entry.bytes += bytes;
    this.bytes += bytes;
    if (this.bytes <= this.#max) return true;
    this.overLimit = true;
    this.close();
    return false;
  }

  close(): void {
    for (const socket of this.#sockets) socket.destroy();
  }
}

export class Gates {
  readonly #open = new Map<string, { gate: Gate; timer: NodeJS.Timeout }>();

  open({ client, maxBytes, ttlMs }: GateOptions): boolean {
    if (this.#open.has(client)) return false;
    const gate = new Gate(maxBytes);
    const timer = setTimeout(() => this.close(client), ttlMs);
    this.#open.set(client, { gate, timer });
    return true;
  }

  get(client: string): Gate | null {
    const gate = this.#open.get(client)?.gate;
    return gate && !gate.overLimit ? gate : null;
  }

  spent(client: string): boolean {
    return this.#open.get(client)?.gate.overLimit ?? false;
  }

  close(client: string): Gate | null {
    const entry = this.#open.get(client);
    if (!entry) return null;
    clearTimeout(entry.timer);
    this.#open.delete(client);
    entry.gate.close();
    return entry.gate;
  }
}
