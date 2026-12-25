import { type Client, HimayError, judged } from '@himay/client/connect';
import { launch } from '@himay/rules';
import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { answer, follow, Id, problem } from './answer.ts';
import { Entry, entry, NOTE, scanned } from './shapes.ts';

const Launch = z.object({
  answer: z
    .enum(['stop', 'look', 'go', 'wait'])
    .describe(
      'stop: do not publish. look: a person has to check something. go: nothing was seen. wait: not done yet',
    ),
  reason: z.string().describe('One sentence for the person'),
  next: z.string().describe('What to do now'),
  fix_first: z.array(Entry).describe('Has to be repaired before anyone visits'),
  look_at: z.array(Entry).describe('Cannot be judged from outside, or is worth improving. The first five'),
  scan_id: z.string(),
  page: z.string(),
  note: z.string(),
});

const NEXT = {
  stop: 'Repair everything under fix_first, publish, and call check_before_launch again with the url.',
  look: 'Tell the person in plain words what is under look_at and what they have to check. Do not call it safe yourself.',
  go: 'Tell the person that nothing was seen on this page, and that other pages and what happens after signing in were not looked at.',
  wait: 'Call check_before_launch again with this scan_id in a few seconds.',
};
const KEY = ' Taking a key out of the code is not enough: ask the person to cancel it at its service.';

/** The one question of someone who builds with AI: can this go online? */
export function registerLaunch(server: McpServer, client: Client): void {
  server.registerTool(
    'check_before_launch',
    {
      title: 'Check a site before launch',
      description:
        'Answers whether a web page is ready for strangers: stop, look or go, with the reason and the repairs. Use it before you say that a site is finished, live or safe. It opens the published page once in a real browser and looks for secret keys, leaked personal data, a test version put online, calls to localhost and more. Takes up to 45 seconds. Give url for a new look, or scan_id to judge a scan that is already there.',
      inputSchema: z.object({
        url: z.string().optional().describe('A public address, also a preview address. Not localhost'),
        scan_id: Id.optional(),
      }),
      outputSchema: Launch,
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    },
    async ({ url, scan_id }, context) => {
      try {
        if (!url && !scan_id) throw new HimayError('usage', 'Give a url or a scan_id.');
        const id = scan_id ?? (await client.start(url as string, context.mcpReq.signal));
        const report = await follow(client, id, context);
        if (!report) {
          const reason = 'The page is still being looked at.';
          const rest = { fix_first: [], look_at: [], page: url ?? '', note: NOTE };
          return answer({ answer: 'wait', reason, next: NEXT.wait, scan_id: id, ...rest });
        }
        const { page } = scanned(judged(report));
        const { answer: said, reason, stop, look } = launch(report);
        const key = [...stop, ...look].some(({ rule }) => rule === 'exposed-key');
        return answer({
          answer: said,
          reason,
          next: `${NEXT[said]}${key ? KEY : ''}`,
          fix_first: stop.map((finding) => entry(finding, report)),
          look_at: look.slice(0, 5).map((finding) => entry(finding, report)),
          scan_id: id,
          page,
          note: NOTE,
        });
      } catch (error) {
        return problem(error);
      }
    },
  );
}
