import type { LiveEvent } from '@himay/schema';

/** Sends events in groups, in order, so a busy page costs ten writes a second and not a thousand. */
export function createBatch(save: (from: number, events: LiveEvent[]) => Promise<void>, everyMs = 100) {
  let waiting: LiveEvent[] = [];
  let next = 1;
  let chain = Promise.resolve();
  const flush = () => {
    if (!waiting.length) return chain;
    const events = waiting;
    const from = next;
    waiting = [];
    next += events.length;
    // The live view may miss a beat; the report is what counts.
    chain = chain
      .then(() => save(from, events))
      .catch((error: Error) => console.error('events not saved:', error.message));
    return chain;
  };
  const timer = setInterval(flush, everyMs);
  return {
    add: (event: LiveEvent) => void waiting.push(event),
    end: () => {
      clearInterval(timer);
      return flush();
    },
  };
}
