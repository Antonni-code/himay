import { exports } from 'cloudflare:workers';
import { api, callerOf } from './api.ts';

export { Desk } from './desk.ts';
export { Door } from './door.ts';
export { Scan } from './scan.ts';

export default {
  async fetch(request): Promise<Response> {
    const ip = callerOf(request);
    if (new URL(request.url).pathname !== '/mcp') return api(request, ip);
    // One object for each question: it may think longer than this Worker may, and it is gone afterwards.
    const desk = exports.Desk.get(exports.Desk.newUniqueId());
    return desk.answer(request, ip);
  },
} satisfies ExportedHandler<Env>;
