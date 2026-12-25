import { type Client, clean, HimayError } from '@himay/client/connect';
import type { Report } from '@himay/schema';
import type { ServerContext } from '@modelcontextprotocol/server';
import { z } from 'zod';

/** Clients commonly give up after 60 seconds, so a slow scan answers "running" before that. */
const PATIENCE = 45_000;

/** Online, an id carries the key of its scan behind a dot, because nobody signs in there. */
export const Id = z
  .string()
  .regex(/^[\w-]{22}(?:\.[\w-]{22})?$/, 'That is not a scan id. scan_url returns it.')
  .describe('The scan_id of an earlier answer, whole');

export const answer = (value: Record<string, unknown>) => {
  const structuredContent = clean(value);
  return { structuredContent, content: [{ type: 'text' as const, text: JSON.stringify(structuredContent) }] };
};

export const problem = (error: unknown) => {
  // What we did not write ourselves may quote something from the page.
  const text = error instanceof HimayError ? error.message : 'Himay could not do that. Try once more.';
  return { isError: true, content: [{ type: 'text' as const, text }] };
};

/** Waits for a scan and says so on the way. Null when it takes longer than an agent waits. */
export function follow(client: Client, id: string, { mcpReq }: ServerContext): Promise<Report | null> {
  const { signal, _meta, notify } = mcpReq;
  const progressToken = _meta?.progressToken;
  let progress = 0;
  const onStatus = (message: string) => {
    if (progressToken === undefined) return;
    const params = { progressToken, progress: ++progress, message };
    // A client that stopped listening is no reason to lose the scan.
    notify({ method: 'notifications/progress', params }).catch(() => {});
  };
  return client.wait(id, { signal, onStatus, most: PATIENCE });
}
