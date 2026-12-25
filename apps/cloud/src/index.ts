import { exports } from 'cloudflare:workers';
import { checkUrl } from '@himay/address';
import { getDomain } from 'tldts';
import { homeOf, readerOf } from '../../web/api/who.ts';
import { ONWARD } from './check.ts';
import { isName } from './limits.ts';
import { CHECK } from './scan.ts';

export { Door } from './door.ts';
export { Scan } from './scan.ts';

const HEADERS = {
  'cache-control': 'private, no-store',
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
  'x-robots-tag': 'noindex',
};
const json = (status: number, body: unknown, more: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { ...HEADERS, ...more } });
const newKey = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
};
const readerIn = ({ headers }: Request) =>
  readerOf({
    headers: {
      authorization: headers.get('authorization') ?? undefined,
      cookie: headers.get('cookie') ?? undefined,
    },
  });

async function readBody(request: Request): Promise<{ url?: unknown } | null> {
  if (Number(request.headers.get('content-length') ?? 0) > 8000) return null;
  return request.json<{ url?: unknown } | null>().catch(() => null);
}

/** The same API as apps/web/api, so the screens, the CLI and the MCP server work with either. */
async function start(request: Request): Promise<Response> {
  const body = await readBody(request);
  const checked = checkUrl(typeof body?.url === 'string' ? body.url : '');
  if ('problem' in checked) return json(422, { error: checked.problem });
  const { url } = checked;
  if (!isName(url.hostname)) return json(422, { error: 'names-only' });
  const reader = readerIn(request) ?? newKey();
  const id = newKey();
  const turn = await exports.Door.getByName('door').enter({
    id,
    // Cloudflare writes this header itself and overwrites whatever a visitor sends.
    ip: homeOf(request.headers.get('cf-connecting-ip') ?? 'unknown'),
    target: getDomain(url.hostname, { allowPrivateDomains: true }) ?? url.hostname,
  });
  if ('refused' in turn) return json(429, { error: turn.refused }, { 'retry-after': '60' });
  await exports.Scan.getByName(id).begin({
    id,
    url: url.href,
    masked: `${url.origin}${url.pathname}${url.search ? '?…' : ''}`,
    reader,
    starts: turn.starts,
  });
  const events = `/api/scans/${id}/events`;
  return json(
    202,
    { id, reader, events, report: `/api/scans/${id}` },
    { 'set-cookie': `himay_reader=${reader}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000` },
  );
}

/** Shows whether Cloudflare's guardrails hold. It costs a turn like any scan, so it cannot be used to get more. */
async function check(request: Request): Promise<Response> {
  const checker = exports.Scan.getByName(CHECK);
  const last = await checker.checked();
  if (last) return json(200, last);
  const turn = await exports.Door.getByName('door').enter({
    id: CHECK,
    ip: homeOf(request.headers.get('cf-connecting-ip') ?? 'unknown'),
    target: CHECK,
  });
  if ('refused' in turn) return json(429, { error: turn.refused }, { 'retry-after': '60' });
  return json(200, await checker.check(turn.starts, new URL(request.url).origin));
}

async function read(request: Request, id: string, events: boolean): Promise<Response> {
  const reader = readerIn(request);
  if (!reader) return json(404, { error: 'not-found' });
  const after = events ? Math.max(0, Number(request.headers.get('last-event-id')) || 0) : null;
  const answer = await exports.Scan.getByName(id).read(reader, after);
  if (answer.status !== 200) return json(404, { error: 'not-found' });
  const response = new Response(answer.body, answer);
  for (const [name, value] of Object.entries(HEADERS)) response.headers.set(name, value);
  return response;
}

export default {
  async fetch(request): Promise<Response> {
    const { pathname } = new URL(request.url);
    const work = pathname === '/api/scans' ? start : pathname === '/api/check' ? check : null;
    if (work) {
      if (request.method !== 'POST') return json(405, { error: 'post-only' });
      // Another site's form cannot send JSON without asking first, so it cannot start scans for its visitors.
      if (!request.headers.get('content-type')?.startsWith('application/json'))
        return json(415, { error: 'json-only' });
      return work(request);
    }
    const onward = ONWARD[pathname];
    if (onward && request.method === 'GET') return Response.redirect(onward, 302);
    const [, id, events] = /^\/api\/scans\/([\w-]{22})(\/events)?$/.exec(pathname) ?? [];
    if (!id || request.method !== 'GET') return json(404, { error: 'not-found' });
    return read(request, id, Boolean(events));
  },
} satisfies ExportedHandler<Env>;
