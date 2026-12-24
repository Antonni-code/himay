import type { Message, Send, Session } from '../../worker/src/sessions.ts';

export type Line = {
  /** The browser itself. */
  root: Session;
  /** One page, by the session id Chromium gave when we attached to it. */
  page: (sessionId: string) => Session;
  closed: () => boolean;
  close: () => void;
};

const REPLY_MS = 30_000;

/** Speaks Chromium's own protocol over one WebSocket. */
export function createLine(socket: WebSocket): Line {
  const waiting = new Map<number, { done: (value: Message) => void; fail: (error: Error) => void }>();
  const listeners = new Map<string, ((params: Message) => void)[]>();
  let last = 0;
  let closed = false;

  const session = (sessionId?: string): Session => {
    const send: Send = (method, params = {}) =>
      new Promise((resolve, reject) => {
        if (closed) return reject(new Error('gone'));
        const id = ++last;
        const timer = setTimeout(() => {
          waiting.delete(id);
          reject(new Error(`${method} got no reply`));
        }, REPLY_MS);
        waiting.set(id, {
          done: (value) => {
            clearTimeout(timer);
            resolve(value);
          },
          fail: (error) => {
            clearTimeout(timer);
            reject(error);
          },
        });
        socket.send(JSON.stringify({ id, method, params, ...(sessionId && { sessionId }) }));
      });
    return {
      send,
      on: (method, hear) => {
        const key = `${sessionId ?? ''} ${method}`;
        listeners.set(key, [...(listeners.get(key) ?? []), hear]);
      },
    };
  };

  const end = () => {
    closed = true;
    for (const { fail } of waiting.values()) fail(new Error('gone'));
    waiting.clear();
  };
  socket.addEventListener('close', end);
  socket.addEventListener('error', end);
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(typeof data === 'string' ? data : new TextDecoder().decode(data)) as Message;
    if (message.id === undefined) {
      for (const hear of listeners.get(`${message.sessionId ?? ''} ${message.method}`) ?? [])
        hear(message.params);
      return;
    }
    const reply = waiting.get(message.id);
    waiting.delete(message.id);
    if (message.error) reply?.fail(new Error(message.error.message));
    else reply?.done(message.result);
  });
  return {
    root: session(),
    page: session,
    closed: () => closed,
    close: () => {
      end();
      socket.close();
    },
  };
}
