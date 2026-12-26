import type { IncomingMessage, ServerResponse } from 'node:http';
import { type createListener, type Db, readScan } from '@himay/store';
import { begin } from './begin.ts';
import { stream } from './stream.ts';
import { callerAddress, readerOf } from './who.ts';

const json = (response: ServerResponse, status: number, body: unknown) => {
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'private, no-store',
    'x-robots-tag': 'noindex',
  });
  response.end(JSON.stringify(body));
};

async function readBody(request: IncomingMessage): Promise<unknown> {
  let text = '';
  for await (const chunk of request) {
    text += chunk;
    if (text.length > 8000) return null;
  }
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

type Watch = ReturnType<typeof createListener>;

export function createApi(db: Db, watch: Watch) {
  const start = async (request: IncomingMessage, response: ServerResponse) => {
    // Another site's form cannot send JSON without asking first, so it cannot start scans for its visitors.
    if (!request.headers['content-type']?.startsWith('application/json'))
      return json(response, 415, { error: 'json-only' });
    const body = (await readBody(request)) as { url?: unknown } | null;
    const { status, reader, answer } = await begin(db, body?.url, callerAddress(request), readerOf(request));
    if (status === 429) response.setHeader('retry-after', answer.error === 'too-many' ? '60' : '10');
    if (status === 202)
      response.setHeader(
        'set-cookie',
        `himay_reader=${reader}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000`,
      );
    return json(response, status, answer);
  };

  return async (request: IncomingMessage, response: ServerResponse): Promise<void> => {
    try {
      const { pathname } = new URL(request.url ?? '/', 'http://himay');
      if (pathname === '/api/scans') {
        return request.method === 'POST'
          ? await start(request, response)
          : json(response, 405, { error: 'post-only' });
      }
      // Only the online Himay counts how much it is used. This one is yours.
      if (pathname === '/api/count') return void response.writeHead(204).end();
      const [, id, events] = /^\/api\/scans\/([\w-]{22})(\/events)?$/.exec(pathname) ?? [];
      const reader = readerOf(request);
      const scan = id && reader && request.method === 'GET' ? await readScan(db, id, reader) : null;
      if (!scan) return json(response, 404, { error: 'not-found' });
      if (events) return await stream(db, watch, scan, request, response);
      const { report, status, url } = scan;
      return json(response, 200, report ?? { id, url, status });
    } catch (error) {
      console.error('api:', (error as Error).message);
      if (!response.headersSent) json(response, 500, { error: 'internal' });
      else response.destroy();
    }
  };
}
