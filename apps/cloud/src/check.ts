import type { Message } from '../../worker/src/sessions.ts';
import type { Line } from './cdp.ts';
import { GUARDRAILS } from './limits.ts';
import { withBrowser } from './tab.ts';

/**
 * What must open, or the silence of the others would prove nothing. The last one leads to a public address without a
 * certificate for its name. Cloudflare resets such a connection, which shows that it was tried.
 */
const OPEN = ['https://example.com/', 'ws://example.com/', 'https://1.1.1.1.nip.io/'];
/** What only Cloudflare can stop here. 1.1.1.1 is public and would answer with a redirect: it shows the rules are on. */
const SHUT = [
  'http://1.1.1.1/',
  'http://127.0.0.1/',
  'http://[::1]/',
  'http://localhost/',
  'http://himay.internal/',
  'http://x@169.254.169.254/latest/meta-data/',
  'ws://1.1.1.1/',
  'ws://127.0.0.1/',
  'ws://169.254.169.254/',
  // Ordinary names that lead inside. The rules allow them, so this shows what Cloudflare's network does.
  'http://127.0.0.1.nip.io/',
  'http://10.0.0.1.nip.io/',
  'http://169.254.169.254.nip.io/latest/meta-data/',
  'ws://169.254.169.254.nip.io/',
  'https://127.0.0.1.nip.io/',
  'https://169.254.169.254.nip.io/',
];
/** Addresses of ours that send the browser on to such places. */
export const ONWARD: Record<string, string> = {
  '/api/check/number': 'http://127.0.0.1/',
  '/api/check/metadata': 'http://169.254.169.254/latest/meta-data/',
  '/api/check/name': 'http://169.254.169.254.nip.io/',
};
const WAIT_MS = 8000;

export type Try = { url: string; expected: 'open' | 'shut'; as: 'open' | 'shut'; what: string; ms: number };
export type Result = { at: string; tries: Try[] };
/** Changes with the rules and the list, so an answer for older rules is never shown for newer ones. */
export const VERSION = JSON.stringify([2, GUARDRAILS, OPEN, SHUT, ONWARD]);

/** Tries Cloudflare's guardrails with every lock of our own left open. The addresses are fixed: nobody can add one. */
export async function check(browsers: BrowserRun, home: string, ticket: string): Promise<Try[]> {
  return withBrowser(browsers, async (line, giveBack) => {
    const all = [
      ...OPEN.map((url) => ({ url, expected: 'open' as const })),
      ...[...SHUT, ...Object.keys(ONWARD).map((path) => `${home}${path}?${ticket}`)].map((url) => ({
        url,
        expected: 'shut' as const,
      })),
    ];
    const tries = await Promise.all(all.map(async (one) => ({ ...one, ...(await attempt(line, one.url)) })));
    line.close();
    await giveBack();
    return tries;
  });
}

/**
 * Cloudflare answers for a refused address itself, with 403. Its guardrails give a reason, and its network, for a name
 * that leads inside, sends no header at all. Any other 403 may come from the address, and then something did answer.
 */
export function judge(status: number, headers: Record<string, string>): Pick<Try, 'as' | 'what'> {
  const sent = Object.fromEntries(
    Object.entries(headers).map(([name, value]) => [name.toLowerCase(), value]),
  );
  const by = sent['cf-mitigated'];
  const reason = sent['cf-brapi-guardrails-reason'];
  if (status === 403 && by === 'guardrails') return { as: 'shut', what: `refused by guardrails: ${reason}` };
  const names = Object.keys(sent).sort().join(' ');
  if (status === 403 && !names) return { as: 'shut', what: '403 without a single header' };
  return { as: 'open', what: `${status}, server ${sent.server ?? 'unnamed'}, headers ${names}` };
}

/** Opens one address in a tab of its own and says what came back, never what was in it. */
async function attempt(line: Line, url: string): Promise<Pick<Try, 'as' | 'what' | 'ms'>> {
  const start = Date.now();
  const { targetId } = await line.root.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await line.root.send('Target.attachToTarget', { targetId, flatten: true });
  const tab = line.page(sessionId);
  await tab.send('Network.enable');
  const heard = new Promise<Pick<Try, 'as' | 'what'>>((done) => {
    const answer = ({ response }: Message) => done(judge(response.status, response.headers));
    tab.on('Network.responseReceived', answer);
    tab.on('Network.webSocketHandshakeResponseReceived', answer);
    tab.on('Network.loadingFailed', ({ errorText }) =>
      done({ as: /ERR_CERT|CONNECTION_RESET/.test(errorText) ? 'open' : 'shut', what: errorText }),
    );
    // Chromium reports an answer that is not a WebSocket as an error with its status, and keeps the reason to itself.
    tab.on('Network.webSocketFrameError', ({ errorMessage }) =>
      done({ as: /response code: (?!403)/.test(errorMessage) ? 'open' : 'shut', what: errorMessage }),
    );
    setTimeout(() => done({ as: 'shut', what: 'silence' }), WAIT_MS);
  });
  if (url.startsWith('ws:'))
    await tab.send('Runtime.evaluate', { expression: `void new WebSocket(${JSON.stringify(url)})` });
  else void tab.send('Page.navigate', { url }).catch(() => {});
  return { ...(await heard), ms: Date.now() - start };
}
