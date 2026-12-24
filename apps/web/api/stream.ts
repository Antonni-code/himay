import type { IncomingMessage, ServerResponse } from 'node:http';
import { type createListener, type Db, readEvents, type Status } from '@himay/store';

const ENDED = new Set<Status>(['complete', 'partial', 'failed']);

/** Sends what happened so far, then what happens next. A dropped connection picks up where it stopped. */
export async function stream(
  db: Db,
  watch: ReturnType<typeof createListener>,
  scan: { id: string; status: Status },
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> {
  let last = Math.max(0, Number(request.headers['last-event-id']) || 0);
  let busy = false;
  let again = false;
  response.writeHead(200, {
    'content-type': 'text/event-stream',
    'cache-control': 'private, no-store',
    'x-accel-buffering': 'no',
  });
  response.write('retry: 1000\n\n');

  const push = async (): Promise<void> => {
    if (busy) {
      again = true;
      return;
    }
    busy = true;
    try {
      do {
        again = false;
        for (const { seq, event } of await readEvents(db, scan.id, last)) {
          response.write(`id: ${seq}\ndata: ${JSON.stringify(event)}\n\n`);
          last = seq;
          if (event.type === 'status' && ENDED.has(event.status)) return stop();
        }
      } while (again);
    } catch {
      stop();
    } finally {
      busy = false;
    }
  };
  const unwatch = watch(scan.id, () => void push());
  // Notifications can be missed while the listener reconnects, so look anyway now and then.
  const beat = setInterval(() => {
    response.write(': still here\n\n');
    void push();
  }, 5000);
  const stop = () => {
    clearInterval(beat);
    unwatch();
    response.end();
  };
  request.once('close', stop);
  await push();
  if (response.writableEnded || !ENDED.has(scan.status)) return;
  // Finished long ago and its events are gone: say how it ended.
  response.write(`data: ${JSON.stringify({ type: 'status', status: scan.status })}\n\n`);
  stop();
}
