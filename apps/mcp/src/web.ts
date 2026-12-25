import { type Client, connect, HimayError } from '@himay/client/connect';
import { createMcpHandler } from '@modelcontextprotocol/server';
import { createServer } from './server.ts';

/** What an agent may ask. The rest of the protocol keeps streams open, and there is nothing to send on them. */
const ASKED = /^(?:initialize|ping|server\/discover|tools\/(?:list|call)|notifications\/[\w/]+)$/;
const MOST = 16_000;
const HEADERS = { 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff' };

const newKey = (): string =>
  btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

const refuse = (status: number, message: string, code = -32600, more = {}) =>
  Response.json(
    { jsonrpc: '2.0', id: null, error: { code, message } },
    { status, headers: { ...HEADERS, ...more } },
  );

/** What was sent, or nothing once it is longer than any honest question. It never holds more than that. */
export async function short(request: Request, most = MOST): Promise<string | null> {
  const decoder = new TextDecoder();
  let text = '';
  let size = 0;
  for await (const part of request.body ?? []) {
    size += part.byteLength;
    if (size > most) return null;
    text += decoder.decode(part, { stream: true });
  }
  return text + decoder.decode();
}

/**
 * Nobody signs in here and nothing is remembered between two questions. So every scan gets a key of its own, and the
 * agent carries it as part of the id: "<scan>.<key>". Who does not have it learns nothing, as on the screens.
 */
export function carrying(get: typeof fetch, pause?: number): Client {
  const as = (key: string) => connect({ server: 'http://himay', key, fetch: get, ...(pause && { pause }) });
  const open = (ticket: string) => {
    const [id = '', key] = ticket.split('.');
    if (!key) throw new HimayError('gone');
    return { id, client: as(key) };
  };
  return {
    server: 'http://himay',
    async start(url, signal) {
      const key = newKey();
      return `${await as(key).start(url, signal)}.${key}`;
    },
    async read(ticket, signal) {
      const { id, client } = open(ticket);
      return client.read(id, signal);
    },
    async finished(ticket, signal) {
      const { id, client } = open(ticket);
      return client.finished(id, signal);
    },
    async wait(ticket, options) {
      const { id, client } = open(ticket);
      return client.wait(id, options);
    },
  };
}

/** One question of an agent over the web. `get` reaches the same API as the screens, with the same limits. */
export async function serveMcp(request: Request, get: typeof fetch, pause?: number): Promise<Response> {
  // A page in a browser has no business here. This also stops one that pretends to be a Himay on this computer.
  if (/^(?:https?:|null$)/i.test(request.headers.get('origin') ?? ''))
    return refuse(403, 'Not from a web page.');
  // A person who opens the address wants to know what it is for.
  if (request.method === 'GET' && request.headers.get('accept')?.includes('text/html'))
    return new Response(null, { status: 302, headers: { location: '/connect' } });
  if (request.method !== 'POST') return refuse(405, 'Send a question with POST.', -32000, { allow: 'POST' });
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json'))
    return refuse(415, 'JSON only.');
  const text = await short(request);
  if (text === null) return refuse(413, 'That is too long.');
  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(text);
  } catch {
    return refuse(400, 'That is not JSON.', -32700);
  }
  const { method } = (parsedBody ?? {}) as { method?: unknown };
  if (typeof method !== 'string' || !ASKED.test(method))
    return refuse(400, 'Himay does not offer that.', -32601);
  const handler = createMcpHandler(() => createServer(carrying(get, pause)), {
    maxSubscriptions: 1,
    onerror: (error) => console.error('mcp:', error.name),
  });
  const { url, headers, signal } = request;
  const answer = await handler.fetch(new Request(url, { method: 'POST', headers, body: text, signal }), {
    parsedBody,
  });
  const response = new Response(answer.body, answer);
  for (const [name, value] of Object.entries(HEADERS)) response.headers.set(name, value);
  return response;
}
