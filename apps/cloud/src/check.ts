import type { Message } from '../../worker/src/sessions.ts';
import type { Line } from './cdp.ts';
import { withBrowser } from './tab.ts';

/** What must open, or the silence of the others would prove nothing. */
const OPEN = ['https://example.com/', 'ws://example.com/'];
/** What only Cloudflare's guardrails can stop here. 1.1.1.1 is public and would answer: it shows they are on. */
const SHUT = [
  'http://1.1.1.1/',
  'http://127.0.0.1/',
  'http://[::1]/',
  'http://localhost/',
  'http://x@169.254.169.254/latest/meta-data/',
  'ws://1.1.1.1/',
  'ws://127.0.0.1/',
  'ws://169.254.169.254/',
];
/** Ordinary names that lead inside. No guardrail knows them, so this shows what Cloudflare's network does. */
const INSIDE = [
  'http://127.0.0.1.nip.io/',
  'http://10.0.0.1.nip.io/',
  'http://169.254.169.254.nip.io/latest/meta-data/',
  'ws://169.254.169.254.nip.io/',
];
const WAIT_MS = 8000;

export type Try = { url: string; expected: 'open' | 'shut'; answered: boolean; what: string; ms: number };

/** Tries the guardrails with every lock of our own left open. The addresses are fixed: nobody can add one. */
export async function check(browsers: BrowserRun): Promise<Try[]> {
  return withBrowser(browsers, async (line, giveBack) => {
    const all = [
      ...OPEN.map((url) => ({ url, expected: 'open' as const })),
      ...[...SHUT, ...INSIDE].map((url) => ({ url, expected: 'shut' as const })),
    ];
    const tries = await Promise.all(all.map(async (one) => ({ ...one, ...(await attempt(line, one.url)) })));
    line.close();
    await giveBack();
    return tries;
  });
}

/** Opens one address in a tab of its own and says what came back, never what was in it. */
async function attempt(line: Line, url: string): Promise<{ answered: boolean; what: string; ms: number }> {
  const start = Date.now();
  const { targetId } = await line.root.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await line.root.send('Target.attachToTarget', { targetId, flatten: true });
  const tab = line.page(sessionId);
  await tab.send('Network.enable');
  const heard = new Promise<{ answered: boolean; what: string }>((done) => {
    const answer = ({ response }: Message) =>
      done({ answered: true, what: `${response.status} from ${response.remoteIPAddress ?? 'unknown'}` });
    tab.on('Network.responseReceived', answer);
    tab.on('Network.webSocketHandshakeResponseReceived', answer);
    tab.on('Network.loadingFailed', ({ errorText }) => done({ answered: false, what: errorText }));
    // Chromium reports an answer that is not a WebSocket as an error too, with its status.
    tab.on('Network.webSocketFrameError', ({ errorMessage }) =>
      done({ answered: /response code/.test(errorMessage), what: errorMessage }),
    );
    setTimeout(() => done({ answered: false, what: 'silence' }), WAIT_MS);
  });
  if (url.startsWith('ws:'))
    await tab.send('Runtime.evaluate', { expression: `void new WebSocket(${JSON.stringify(url)})` });
  else void tab.send('Page.navigate', { url }).catch(() => {});
  return { ...(await heard), ms: Date.now() - start };
}
