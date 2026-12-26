import { exports } from 'cloudflare:workers';
import { checkUrl } from '@himay/address';
import { short } from '@himay/mcp/web';
import { getDomain } from 'tldts';
import { homeOf, readerOf } from '../../web/api/who.ts';
import { ONWARD } from './check.ts';
import { isName } from './limits.ts';
import { CHECK } from './scan.ts';
import { isNew } from './total.ts';

const HEADERS = {
  'cache-control': 'private, no-store',
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
  'x-robots-tag': 'noindex',
};
/** Cloudflare writes this header itself and overwrites whatever a visitor sends. */
export const callerOf = ({ headers }: Request): string =>
  homeOf(headers.get('cf-connecting-ip') ?? 'unknown');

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
  try {
    return JSON.parse((await short(request, 8000)) ?? 'null');
  } catch {
    return null;
  }
}

/** The same API as apps/web/api, so the screens, the CLI and the MCP server work with either. */
async function start(request: Request, ip: string): Promise<Response> {
  const body = await readBody(request);
  const checked = checkUrl(typeof body?.url === 'string' ? body.url : '');
  if ('problem' in checked) return json(422, { error: checked.problem });
  const { url } = checked;
  if (!isName(url.hostname)) return json(422, { error: 'names-only' });
  const known = readerIn(request);
  const reader = known ?? newKey();
  const id = newKey();
  const turn = await exports.Door.getByName('door').enter({
    id,
    ip,
    target: getDomain(url.hostname, { allowPrivateDomains: true }) ?? url.hostname,
    first: isNew(request.headers, known),
  });
  if ('refused' in turn) return json(429, { error: turn.refused }, { 'retry-after': '60' });
  await exports.Scan.getByName(id).begin({
    id,
    url: url.href,
    // Until there is a report. A path can hold a secret as well, such as a link to set a new password.
    masked: url.href === `${url.origin}/` ? url.href : `${url.origin}/…`,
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
async function check(request: Request, ip: string): Promise<Response> {
  const checker = exports.Scan.getByName(CHECK);
  const last = await checker.checked();
  if (last) return json(200, last);
  const id = newKey();
  const turn = await exports.Door.getByName('door').enter({
    id,
    ip,
    target: CHECK,
  });
  if ('refused' in turn) return json(429, { error: turn.refused }, { 'retry-after': '60' });
  return json(200, await checker.check(id, turn.starts, new URL(request.url).origin));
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

/** Everything under /api. `ip` comes on its own, because an agent's question arrives here in a request of ours. */
export async function api(request: Request, ip: string): Promise<Response> {
  const { pathname, search } = new URL(request.url);
  const work = pathname === '/api/scans' ? start : pathname === '/api/check' ? check : null;
  if (work) {
    if (request.method !== 'POST') return json(405, { error: 'post-only' });
    // Another site's form cannot send JSON without asking first, so it cannot start scans for its visitors.
    if (!request.headers.get('content-type')?.startsWith('application/json'))
      return json(415, { error: 'json-only' });
    return work(request, ip);
  }
  if (pathname === '/api/count' && request.method === 'GET')
    return json(200, await exports.Door.getByName('door').total(), { 'cache-control': 'public, max-age=60' });
  const onward = ONWARD[pathname];
  // Only for the self-check while it runs. Left open, others could use this address to send a server of someone else inside.
  if (onward && (await exports.Scan.getByName(CHECK).expects(search.slice(1))))
    return Response.redirect(onward, 302);
  const [, id, events] = /^\/api\/scans\/([\w-]{22})(\/events)?$/.exec(pathname) ?? [];
  if (!id || request.method !== 'GET') return json(404, { error: 'not-found' });
  return read(request, id, Boolean(events));
}
