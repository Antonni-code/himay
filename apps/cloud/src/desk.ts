import { DurableObject } from 'cloudflare:workers';
import { serveMcp } from '@himay/mcp/web';
import { api } from './api.ts';

/** Every look costs calls inside Cloudflare, so an agent's scan is looked at less often than on a screen. */
const PAUSE = 1500;

/** Where agents ask. It keeps nothing: it reaches scans through the same API, limits and day's budget as the screens. */
export class Desk extends DurableObject<Env> {
  answer(request: Request, ip: string): Promise<Response> {
    return serveMcp(request, (input, init) => api(new Request(input, init), ip), PAUSE);
  }
}
