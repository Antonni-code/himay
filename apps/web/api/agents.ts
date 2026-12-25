import type { IncomingMessage, ServerResponse } from 'node:http';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { ReadableStream } from 'node:stream/web';
import { serveMcp } from '@himay/mcp/web';
import { type Db, readScan } from '@himay/store';
import { begin } from './begin.ts';
import { callerAddress, readerOf } from './who.ts';

/** The same two questions the screens ask, answered here without going over the network. */
const within =
  (db: Db, ip: string): typeof fetch =>
  async (input, init) => {
    const { pathname } = new URL(String(input));
    const authorization = new Headers(init?.headers).get('authorization') ?? '';
    const reader = readerOf({ headers: { authorization } });
    if (init?.method === 'POST') {
      const { url } = JSON.parse(String(init.body)) as { url?: unknown };
      const { status, answer } = await begin(db, url, ip, reader);
      return Response.json(answer, { status });
    }
    const id = pathname.split('/').at(-1) ?? '';
    const scan = reader ? await readScan(db, id, reader) : null;
    if (!scan) return Response.json({ error: 'not-found' }, { status: 404 });
    return Response.json(scan.report ?? { id, url: scan.url, status: scan.status });
  };

/** Where agents ask, at /mcp. */
export function createAgents(db: Db) {
  return async (request: IncomingMessage, response: ServerResponse): Promise<void> => {
    const left = new AbortController();
    response.once('close', () => left.abort());
    try {
      const { method = 'GET', headers } = request;
      const asked = new Request('http://himay/mcp', {
        method,
        headers: Object.entries(headers).flatMap(([name, value]): [string, string][] =>
          value === undefined ? [] : [[name, String(value)]],
        ),
        signal: left.signal,
        ...(method === 'POST' && { body: Readable.toWeb(request) as BodyInit, duplex: 'half' as const }),
      });
      const answer = await serveMcp(asked, within(db, callerAddress(request)));
      response.writeHead(answer.status, Object.fromEntries(answer.headers));
      if (!answer.body) return void response.end();
      await pipeline(Readable.fromWeb(answer.body as ReadableStream), response);
    } catch (error) {
      // Somebody who left is not a problem.
      if (!left.signal.aborted) console.error('mcp:', (error as Error).name);
      if (response.headersSent) response.destroy();
      else response.writeHead(500).end();
    }
  };
}
