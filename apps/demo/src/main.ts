import http from 'node:http';
import { attack } from './attack.ts';
import { market, marketFiles, marketMended } from './market.ts';
import { startNames } from './names.ts';
import { afternoon, afternoonApp, app, crowd, home, mended, picture, tag } from './pages.ts';

const hero = picture(1600, 800, true);
const logo = picture(80, 40, true);
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

type Reply = { type: string; body: string | Buffer; wait?: number; headers?: Record<string, string> };
const js = 'text/javascript';

const files: Record<string, Reply> = {
  ...Object.fromEntries(
    Object.entries(marketFiles).map(([path, body]) => [
      path,
      { type: path.endsWith('.js') ? js : 'text/html; charset=utf-8', body, wait: 90 },
    ]),
  ),
  '/': {
    type: 'text/html; charset=utf-8',
    body: home,
    headers: { 'set-cookie': 'seen=1; Max-Age=31536000' },
  },
  '/crowd': { type: 'text/html', body: crowd(300) },
  '/crowd/more': { type: 'text/html', body: crowd(900) },
  '/afternoon': { type: 'text/html', body: afternoon },
  '/afternoon.js': { type: js, body: afternoonApp },
  '/base.css': {
    type: 'text/css',
    body: '@import "/theme.css"; body { font: 18px system-ui; margin: 40px }',
    wait: 250,
  },
  '/theme.css': { type: 'text/css', body: '@import "/colours.css"; h1 { font-size: 40px }', wait: 250 },
  '/colours.css': { type: 'text/css', body: 'body { background: #f6f3ec; color: #1b1916 }', wait: 250 },
  '/app.js': { type: js, body: app, wait: 200 },
  '/late.js': {
    type: js,
    body: 'document.body.dataset.ready = "yes";',
    headers: { 'cache-control': 'max-age=3600' },
  },
  '/hero.png': { type: 'image/png', body: hero, wait: 400 },
  '/logo.png': { type: 'image/png', body: logo },
  '/logo-copy.png': { type: 'image/png', body: logo },
  '/api/items': { type: 'application/json', body: '{"items":[1,2,3]}', wait: 80 },
  '/tag.js': { type: js, body: tag, wait: 60 },
  '/collect': { type: 'image/gif', body: Buffer.from('R0lGODlhAQABAAAAACwAAAAAAQABAAA=', 'base64') },
  '/b': { type: 'text/plain', body: 'ok' },
  '/frame': { type: 'text/html', body: '<!doctype html><p>Chat</p><script src="/chat.js"></script>' },
  '/chat.js': { type: js, body: 'fetch("/hello")' },
  '/hello': { type: 'application/json', body: '{}' },
};

/** Broken on the first visit and mended from then on, to scan the same address before and after. */
const visited = new Set<string>();
const repair = (path: string): Reply | undefined => {
  if (!path.startsWith('/repair/')) return;
  const [broken, whole] = path.startsWith('/repair/market') ? [market, marketMended] : [home, mended];
  const body = visited.has(path) ? whole : broken;
  visited.add(path);
  return { type: 'text/html; charset=utf-8', body };
};

http
  .createServer(async (request, response) => {
    const { pathname } = new URL(request.url ?? '/', 'http://demo');
    if (attack(pathname, request, response)) return;
    const file = files[pathname] ?? repair(pathname);
    if (!file)
      return void response.writeHead(404, { 'content-type': 'text/html' }).end('<h1>Nothing here</h1>');
    await pause(file.wait ?? 20);
    response.writeHead(200, {
      'content-type': file.type,
      'content-length': Buffer.byteLength(file.body),
      ...file.headers,
    });
    response.end(file.body);
  })
  .listen(80, () => console.log('demo ready'));

startNames();
