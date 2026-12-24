import { type Client, clean, createClient, judged } from '@himay/client';
import { compare } from '@himay/rules';
import { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { Compared, compared, entry, Found, NOTE, Scanned, scanned } from './shapes.ts';

const INSTRUCTIONS = `Himay opens a public web page once in a real browser and reports what it loads, calls and leaks, and why it is slow.
To repair a page: scan_url, change the code as the fix says, deploy, scan_url again, then compare_scans with both ids. A finding is repaired when its fingerprint is under "fixed".
"confirmed" means the recording proves it. "possible" means check first.
Himay only looks. It never signs in, sends forms or clicks. It cannot open localhost or private networks.
${NOTE}`;

/** Clients commonly give up after 60 seconds, so a slow scan answers "running" before that. */
const PATIENCE = 45_000;

const Id = z.string().regex(/^[\w-]{22}$/, 'A scan id has 22 characters. scan_url returns it.');

const answer = (value: Record<string, unknown>) => {
  const structuredContent = clean(value);
  return { structuredContent, content: [{ type: 'text' as const, text: JSON.stringify(structuredContent) }] };
};
const problem = (error: unknown) => ({
  isError: true,
  content: [{ type: 'text' as const, text: (error as Error).message }],
});

export function createServer(client: Client = createClient()): McpServer {
  const server = new McpServer({ name: 'himay', version: '0.1.0' }, { instructions: INSTRUCTIONS });
  const looks = { readOnlyHint: true, destructiveHint: false, openWorldHint: false };

  server.registerTool(
    'scan_url',
    {
      title: 'Scan a web page',
      description:
        'Open a public web page once in a real browser and return the three worst problems with evidence and a fix. Takes up to 45 seconds. Five scans a minute at most.',
      inputSchema: z.object({ url: z.string().describe('A public http or https address') }),
      outputSchema: Scanned,
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    },
    async ({ url }, { mcpReq: { signal, _meta, notify } }) => {
      try {
        const id = await client.start(url, signal);
        const progressToken = _meta?.progressToken;
        let progress = 0;
        const onStatus = (message: string) => {
          if (progressToken === undefined) return;
          const params = { progressToken, progress: ++progress, message };
          // A client that stopped listening is no reason to lose the scan.
          notify({ method: 'notifications/progress', params }).catch(() => {});
        };
        const report = await client.wait(id, { signal, onStatus, most: PATIENCE });
        if (report) return answer(scanned(judged(report)));
        const summary = 'Still running. Call get_findings with this id in a few seconds.';
        return answer({
          scan_id: id,
          status: 'running',
          page: url,
          summary,
          total: 0,
          verdict: [],
          note: NOTE,
        });
      } catch (error) {
        return problem(error);
      }
    },
  );

  server.registerTool(
    'get_findings',
    {
      title: 'Read the findings of a scan',
      description:
        'Every finding of an earlier scan, worst first, with evidence, a fix and a way to verify it.',
      inputSchema: z.object({
        scan_id: Id,
        lens: z.enum(['slow', 'calls', 'leaks']).optional().describe('Only this kind of problem'),
        certainty: z.enum(['confirmed', 'possible']).optional(),
        limit: z.number().int().min(1).max(50).default(20),
      }),
      outputSchema: Found,
      annotations: looks,
    },
    async ({ scan_id, lens, certainty, limit }, { mcpReq: { signal } }) => {
      try {
        const report = await client.read(scan_id, signal);
        if (!report) {
          return answer({ scan_id, status: 'running', page: '', total: 0, findings: [], note: NOTE });
        }
        const { status, page } = scanned(judged(report));
        const match = report.findings.filter(
          (finding) => (!lens || finding.lens === lens) && (!certainty || finding.certainty === certainty),
        );
        const findings = match.slice(0, limit).map((finding) => entry(finding, report));
        return answer({ scan_id, status, page, total: match.length, findings, note: NOTE });
      } catch (error) {
        return problem(error);
      }
    },
  );

  server.registerTool(
    'compare_scans',
    {
      title: 'Compare two scans of a page',
      description:
        'What a change fixed, broke or left. Use it after a repair, with the scan ids from before and after.',
      inputSchema: z.object({ before: Id, after: Id }),
      outputSchema: Compared,
      annotations: looks,
    },
    async ({ before, after }, { mcpReq: { signal } }) => {
      try {
        const [old, fresh] = await Promise.all([
          client.finished(before, signal),
          client.finished(after, signal),
        ]);
        return answer(compared(compare(old, fresh), old, fresh));
      } catch (error) {
        return problem(error);
      }
    },
  );

  return server;
}
