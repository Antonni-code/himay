import type { LiveEvent } from '@himay/schema';

const ENDED = new Set(['complete', 'partial', 'failed']);
const BEAT_MS = 5000;
const line = (text: string) => new TextEncoder().encode(text);

export type Batch = { from: number; events: LiveEvent[] };

/** Everyone who is watching one scan. Each gets what happened so far, then what happens next. */
export function createAudience() {
  const watchers = new Set<(batch: Batch) => void>();
  return {
    tell: (batch: Batch) => {
      for (const watcher of [...watchers]) watcher(batch);
    },
    /** A dropped connection comes back with the number of the last event it saw. */
    watch(after: number, past: Batch[], status: string): Response {
      let last = after;
      let leave = () => {};
      const body = new ReadableStream<Uint8Array>({
        start(controller) {
          const beat = setInterval(() => controller.enqueue(line(': still here\n\n')), BEAT_MS);
          leave = () => {
            clearInterval(beat);
            watchers.delete(watcher);
          };
          const watcher = ({ from, events }: Batch) => {
            for (const [index, event] of events.entries()) {
              if (from + index <= last) continue;
              last = from + index;
              controller.enqueue(line(`id: ${last}\ndata: ${JSON.stringify(event)}\n\n`));
              if (event.type !== 'status' || !ENDED.has(event.status)) continue;
              leave();
              return controller.close();
            }
          };
          controller.enqueue(line('retry: 1000\n\n'));
          watchers.add(watcher);
          for (const batch of past) if (watchers.has(watcher)) watcher(batch);
          // Finished long ago and its events are gone: say how it ended.
          if (watchers.has(watcher) && ENDED.has(status))
            watcher({ from: last + 1, events: [{ type: 'status', status } as LiveEvent] });
        },
        cancel: () => leave(),
      });
      return new Response(body, {
        headers: { 'content-type': 'text/event-stream', 'cache-control': 'private, no-store' },
      });
    },
  };
}
