import http from 'node:http';
import { createListener, openDb } from '@himay/store';
import next from 'next';
import { createAgents } from './api/agents.ts';
import { createApi } from './api/api.ts';
import { isCalledRight } from './api/who.ts';
import { HEADERS } from './headers.ts';

const port = Number(process.env.PORT ?? 3000);

// The API sits in front of Next instead of inside it: it needs the caller's real address and long-lived streams.
const db = await openDb();
const api = createApi(db, createListener());
const agents = createAgents(db);
const app = next({ dev: process.env.NODE_ENV !== 'production', dir: import.meta.dirname });
await app.prepare();
const screens = app.getRequestHandler();

const server = http.createServer((request, response) => {
  for (const [name, value] of Object.entries(HEADERS)) response.setHeader(name, value);
  if (!isCalledRight(request))
    response.writeHead(421).end('Himay answers to localhost here. Behind your own proxy, set TRUST_PROXY=1.');
  else if (request.url?.startsWith('/api/')) void api(request, response);
  else if (/^\/mcp(?:$|\?)/.test(request.url ?? '')) void agents(request, response);
  else void screens(request, response);
});
server.listen(port, () => console.log(`himay ready on port ${port}`));
for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.on(signal, () => {
    server.closeAllConnections();
    void db.close().finally(() => process.exit(0));
  });
}
