import type { IncomingMessage, ServerResponse } from 'node:http';
import { checkUrl } from '@himay/address';
import { type createListener, createScan, type Db, newKey, readScan } from '@himay/store';
import { getDomain } from 'tldts';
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

/** Shown back to the person and kept in the database: the address without anything that was in its query. */
const withoutQuery = (url: URL) => `${url.origin}${url.pathname}${url.search ? '?…' : ''}`;

export function createApi(db: Db, watch: ReturnType<typeof createListener>) {
  const start = async (request: IncomingMessage, response: ServerResponse) => {
    // Another site's form cannot send JSON without asking first, so it cannot start scans for its visitors.
    if (!request.headers['content-type']?.startsWith('application/json'))
      return json(response, 415, { error: 'json-only' });
    const body = (await readBody(request)) as { url?: unknown } | null;
    const checked = checkUrl(typeof body?.url === 'string' ? body.url : '');
    if ('problem' in checked) return json(response, 422, { error: checked.problem });
    const reader = readerOf(request) ?? newKey();
    const { url } = checked;
    const result = await createScan(db, {
      url: url.href,
      masked: withoutQuery(url),
      target: getDomain(url.hostname, { allowPrivateDomains: true }) ?? url.hostname,
      ip: callerAddress(request),
      reader,
    });
    if ('refused' in result) {
      response.setHeader('retry-after', result.refused === 'too-many' ? '60' : '10');
      return json(response, 429, { error: result.refused });
    }
    response.setHeader(
      'set-cookie',
      `himay_reader=${reader}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000`,
    );
    return json(response, 202, {
      id: result.id,
      reader,
      events: `/api/scans/${result.id}/events`,
      report: `/api/scans/${result.id}`,
    });
  };

  return async (request: IncomingMessage, response: ServerResponse): Promise<void> => {
    try {
      const { pathname } = new URL(request.url ?? '/', 'http://himay');
      if (pathname === '/api/scans') {
        return request.method === 'POST'
          ? await start(request, response)
          : json(response, 405, { error: 'post-only' });
      }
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
