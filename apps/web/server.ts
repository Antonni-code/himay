import http from 'node:http';
import { createListener, openDb } from '@himay/store';
import next from 'next';
import { createApi } from './api/api.ts';

const port = Number(process.env.PORT ?? 3000);
const HEADERS = {
  'content-security-policy':
    "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
};

// The API sits in front of Next instead of inside it: it needs the caller's real address and long-lived streams.
const db = await openDb();
const api = createApi(db, createListener());
const app = next({ dev: process.env.NODE_ENV !== 'production', dir: import.meta.dirname });
await app.prepare();
const screens = app.getRequestHandler();

const server = http.createServer((request, response) => {
  for (const [name, value] of Object.entries(HEADERS)) response.setHeader(name, value);
  if (request.url?.startsWith('/api/')) void api(request, response);
  else void screens(request, response);
});
server.listen(port, () => console.log(`himay ready on port ${port}`));
for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.on(signal, () => {
    server.closeAllConnections();
    void db.close().finally(() => process.exit(0));
  });
}
