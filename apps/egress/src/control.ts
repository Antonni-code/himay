import http from 'node:http';
import type { Gates } from './gates.ts';

const json = (response: http.ServerResponse, status: number, body: unknown) => {
  response.writeHead(status, { 'content-type': 'application/json' });
  response.end(JSON.stringify(body));
};

/** For the worker only: opens the way out for one browser, then closes it and says what went through. */
export function createControl(gates: Gates): http.Server {
  return http.createServer(async (request, response) => {
    const url = new URL(request.url ?? '/', 'http://control');
    if (url.pathname === '/health') return json(response, 200, { ok: true });
    const client = url.searchParams.get('client') ?? '';
    if (url.pathname !== '/gate' || !client) return json(response, 404, {});
    if (request.method === 'POST') {
      const maxBytes = Number(url.searchParams.get('maxBytes'));
      const ttlMs = Number(url.searchParams.get('ttlMs'));
      if (!(maxBytes > 0 && ttlMs > 0 && ttlMs <= 120_000)) return json(response, 400, {});
      return json(response, gates.open({ client, maxBytes, ttlMs }) ? 201 : 409, {});
    }
    if (request.method === 'GET') return json(response, 200, { overLimit: gates.spent(client) });
    if (request.method === 'DELETE') {
      const gate = gates.close(client);
      return gate
        ? json(response, 200, {
            bytes: gate.bytes,
            overLimit: gate.overLimit,
            contacts: [...gate.contacts.values()],
          })
        : json(response, 404, {});
    }
    return json(response, 405, {});
  });
}
