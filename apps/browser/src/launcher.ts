import { spawn } from 'node:child_process';
import { lookup } from 'node:dns/promises';
import http from 'node:http';
import net from 'node:net';
import { createInterface } from 'node:readline';

/**
 * One container, one browser, one scan. The first connection from the worker gets the browser; when it ends the
 * process exits, and Docker starts a clean container because the disk is read-only and /tmp is memory.
 */
const PORT = 9222;
const LIFE_MS = 45_000;
/** Docker waits longer and longer before restarting a container that lived under 10 seconds. */
const LEAST_MS = 10_500;
const WORKER = process.env.WORKER_HOST ?? 'worker';

const flags = [
  '--remote-debugging-port=0',
  '--user-data-dir=/tmp/profile',
  '--disk-cache-dir=/tmp/cache',
  '--proxy-server=http://egress:8080',
  // Chromium skips its proxy for localhost and link-local, which includes cloud metadata. This stops that.
  '--proxy-bypass-list=<-loopback>',
  '--disable-quic',
  '--force-webrtc-ip-handling-policy=disable_non_proxied_udp',
  '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE egress',
  '--disable-background-networking',
  '--disable-component-update',
  '--disable-default-apps',
  '--disable-domain-reliability',
  '--disable-extensions',
  '--disable-sync',
  '--disable-breakpad',
  '--disable-features=MediaRouter,OptimizationHints,Translate,AutofillServerCommunication,InterestFeedContentSuggestions',
  '--deny-permission-prompts',
  '--mute-audio',
  '--no-first-run',
  '--no-pings',
  '--password-store=basic',
  '--use-mock-keychain',
  '--window-size=1366,850',
  'about:blank',
];

const chrome = spawn('/opt/chrome', flags, {
  stdio: ['ignore', 'ignore', 'pipe'],
  env: { HOME: '/tmp', PATH: '/usr/bin:/bin' },
});
let ending = false;
const quit = () => {
  if (ending) return;
  ending = true;
  chrome.kill('SIGKILL');
  setTimeout(() => process.exit(0), Math.max(0, LEAST_MS - performance.now()));
};
chrome.once('exit', (code) => {
  if (ending) return;
  console.error(`chromium ended (${code})`);
  process.exit(1);
});

let endpoint: URL | null = null;
let taken = false;
createInterface({ input: chrome.stderr }).on('line', (line) => {
  const found = /^DevTools listening on (ws:\S+)/.exec(line)?.[1];
  if (found) endpoint = new URL(found);
  // Never the line itself: Chromium repeats what pages write to their console, secrets included.
  else if (/No usable sandbox|Failed to move to new namespace/.test(line))
    console.error('Chromium may not build its sandbox on this machine');
});

/** Another browser on this network must never reach this one, so only the worker's address is served. */
async function fromWorker(request: http.IncomingMessage): Promise<boolean> {
  const answers = await lookup(WORKER, { all: true, family: 4 }).catch(() => []);
  const from = (request.socket.remoteAddress ?? '').replace(/^::ffff:/, '');
  return answers.some(({ address }) => address === from);
}

const server = http.createServer(async (request, response) => {
  const free = endpoint !== null && !taken && (await fromWorker(request));
  response.writeHead(free ? 200 : 503).end();
});

server.on('upgrade', async (request, socket: net.Socket) => {
  socket.on('error', () => socket.destroy());
  if (!(await fromWorker(request)) || taken || !endpoint)
    return void socket.end('HTTP/1.1 409 Taken\r\n\r\n');
  taken = true;
  setTimeout(quit, LIFE_MS);
  const chromium = net.connect(Number(endpoint.port), '127.0.0.1');
  const headers = Object.entries(request.headers)
    .filter(([name]) => name !== 'host' && name !== 'origin')
    .map(([name, value]) => `${name}: ${value}`);
  chromium.write(
    [`GET ${endpoint.pathname} HTTP/1.1`, `host: 127.0.0.1:${endpoint.port}`, ...headers, '', ''].join(
      '\r\n',
    ),
  );
  chromium.pipe(socket);
  socket.pipe(chromium);
  for (const end of [chromium, socket]) end.once('close', quit).on('error', quit);
});

server.listen(PORT, '0.0.0.0');
for (const signal of ['SIGTERM', 'SIGINT'] as const) process.on(signal, () => process.exit(0));
