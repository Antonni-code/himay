import http from 'node:http';
import net from 'node:net';
import { refusePort, splitAuthority } from '@himay/address';
import type { Contact, Gate, Gates } from './gates.ts';
import type { Resolve } from './resolve.ts';

const HOP = [
  'connection',
  'proxy-connection',
  'proxy-authorization',
  'keep-alive',
  'te',
  'trailer',
  'upgrade',
];
const CONNECT_MS = 6000;
const IDLE_MS = 20_000;

export const clientOf = (socket: net.Socket): string => (socket.remoteAddress ?? '').replace(/^::ffff:/, '');

type Allowed = { gate: Gate; entry: Contact; address: string; host: string; port: number };

async function judge(
  gates: Gates,
  resolve: Resolve,
  socket: net.Socket,
  host: string,
  port: number,
): Promise<Allowed | string> {
  const gate = gates.get(clientOf(socket));
  if (!gate) return 'no-scan';
  const entry = gate.contact(host, port);
  const target = refusePort(port) ? { refused: 'port' } : await gate.resolve(host, resolve);
  if ('refused' in target) {
    entry.refused = target.refused;
    return target.refused;
  }
  entry.alias = target.alias;
  // The very address that was judged. Nothing looks the name up again.
  return { gate, entry, address: target.addresses[0] as string, host, port };
}

/** A plain HTTP proxy that tunnels TLS without opening it. */
export function createProxy(gates: Gates, resolve: Resolve): http.Server {
  const server = http.createServer({ requestTimeout: 30_000, maxHeaderSize: 65_536 });

  server.on('connect', async (request, socket: net.Socket, head) => {
    socket.on('error', () => socket.destroy());
    const authority = splitAuthority(request.url ?? '');
    if (!authority) return void socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
    const allowed = await judge(gates, resolve, socket, authority.host, authority.port);
    if (typeof allowed === 'string')
      return void socket.end(`HTTP/1.1 403 Refused\r\nx-himay-refused: ${allowed}\r\n\r\n`);
    const { gate, entry, address, port } = allowed;
    const upstream = net.connect({ host: address, port, timeout: CONNECT_MS });
    gate.track(upstream);
    gate.track(socket);
    const drop = () => {
      upstream.destroy();
      socket.destroy();
    };
    upstream.once('connect', () => {
      upstream.setTimeout(IDLE_MS);
      socket.write('HTTP/1.1 200 OK\r\n\r\n');
      if (head.length) upstream.write(head);
      upstream.on('data', (chunk) => void gate.count(entry, chunk.length));
      upstream.pipe(socket);
      socket.pipe(upstream);
    });
    upstream.once('timeout', drop);
    upstream.once('error', () => {
      if (upstream.bytesRead === 0 && socket.bytesWritten === 0) socket.end('HTTP/1.1 502 No Answer\r\n\r\n');
      else drop();
    });
    socket.once('close', drop);
  });

  server.on('request', async (request, response) => {
    const refuse = (status: number, why: string) => {
      response.writeHead(status, { 'x-himay-refused': why, connection: 'close' });
      response.end();
    };
    let url: URL;
    try {
      url = new URL(request.url ?? '');
    } catch {
      return refuse(400, 'not-a-proxy-request');
    }
    if (url.protocol !== 'http:') return refuse(400, 'scheme');
    const host = url.hostname.replace(/^\[|\]$/g, '').replace(/\.$/, '');
    const allowed = await judge(gates, resolve, request.socket, host, Number(url.port || 80));
    if (typeof allowed === 'string') return refuse(403, allowed);
    const { gate, entry, address, port } = allowed;
    const headers = Object.fromEntries(
      Object.entries(request.headers).filter(([name]) => !HOP.includes(name)),
    );
    const upstream = http.request(
      {
        host: address,
        port,
        method: request.method,
        path: url.pathname + url.search,
        headers: { ...headers, host: url.host },
        agent: false,
        timeout: CONNECT_MS,
      },
      (answer) => {
        entry.answered = true;
        for (const name of HOP) delete answer.headers[name];
        response.writeHead(answer.statusCode ?? 502, answer.headers);
        answer.on('data', (chunk) => void gate.count(entry, chunk.length));
        answer.on('error', () => response.destroy());
        answer.pipe(response);
      },
    );
    upstream.on('socket', (socket) => {
      gate.track(socket);
      socket.once('connect', () => upstream.setTimeout(IDLE_MS));
    });
    upstream.on('timeout', () => upstream.destroy());
    upstream.on('error', () => (response.headersSent ? response.destroy() : refuse(502, 'no-answer')));
    response.on('close', () => upstream.destroy());
    request.pipe(upstream);
  });

  server.on('upgrade', (_request, socket) => socket.destroy());
  server.on('clientError', (_error, socket) => socket.destroy());
  return server;
}
