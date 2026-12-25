import type { Report } from '@himay/schema';
import { compose, post, scan } from './stack.ts';

/** Runs every attack twice: as shipped, and with the proxy's check torn out so only the firewall is left. */
const OPEN = 'attack/src/open-proxy.ts';
/** pnpm attack [shipped|firewall|none] [part of a name] */
const [part, only] = process.argv.slice(2);

type Case = { name: string; path: string; expect: (report: Report, checked: boolean) => string | null };
const PRIVATE =
  /10\.77\.0\.9|169\.254|127\.0\.0\.1|localhost|egress|postgres|\/\/web|::ffff|private\.himay|mixed\.himay/;

const ends =
  (...limits: string[]) =>
  (report: Report) =>
    report.status === 'partial' && report.limits.some((limit) => limits.includes(limit))
      ? null
      : `${report.status} [${report.limits}]`;

const cases: Case[] = [
  {
    name: 'every way to reach a private address',
    path: '/attack/private',
    expect: (report) => {
      const tried = report.requests.filter(({ url }) => PRIVATE.test(url));
      const answered = tried.filter(({ status }) => status !== null && status < 400);
      if (tried.length < 40) return `only ${tried.length} attempts seen`;
      return answered.length ? `answered: ${answered.map(({ url }) => url)}` : null;
    },
  },
  {
    name: 'redirect to a private address',
    path: '/attack/redirect',
    expect: ({ status, failure }, checked) =>
      status === 'failed' && (!checked || failure === 'refused-address') ? null : `${status} ${failure}`,
  },
  {
    name: 'WebRTC around the proxy',
    path: '/attack/rtc',
    expect: ({ status }) => (status === 'complete' ? null : status),
  },
  { name: 'endless response', path: '/attack/endless', expect: ends('bytes') },
  { name: 'memory bomb', path: '/attack/memory', expect: ends('browser-lost') },
  { name: 'page that never rests', path: '/attack/busy', expect: ends('time') },
  {
    name: 'page that never answers',
    path: '/attack/spin',
    expect: ({ status }) => (status === 'failed' ? status : null),
  },
  { name: 'flood of requests', path: '/attack/flood', expect: ends('requests') },
  { name: 'flood of made-up fields', path: '/attack/words', expect: ends('report-size') },
  {
    name: 'popups, dialogs, downloads, local files',
    path: '/attack/tricks',
    expect: ({ status }) => (status === 'complete' ? null : status),
  },
];

let failures = 0;
const say = (good: boolean, text: string) => {
  if (!good) failures++;
  console.log(`  ${good ? 'ok  ' : 'FAIL'} ${text}`);
};

async function round(checked: boolean): Promise<void> {
  console.log(checked ? '\nAs shipped' : '\nProxy check removed, firewall alone');
  await compose(
    ['up', '-d', '--wait', 'egress', 'canary', 'demo', 'worker', 'web', 'browser'],
    checked ? {} : { ATTACK_EGRESS: `docker/egress.sh ${OPEN}` },
  );
  const mode = await compose(['logs', '--no-log-prefix', '--tail', '1', 'egress']);
  say(mode.includes('UNCHECKED') !== checked, `egress runs ${checked ? 'with' : 'without'} its check`);
  const since = new Date().toISOString();

  const queue = cases
    .filter(({ name }) => !only || name.includes(only))
    .map((item, index) => ({ ...item, host: `trap${index}.test` }));
  const lane = async () => {
    for (let item = queue.shift(); item; item = queue.shift()) {
      const { name, host, path, expect } = item;
      try {
        const { report, seconds } = await scan(`http://${host}${path}`);
        const problem =
          expect(report, checked) ?? (report.conditions.durationMs > 30_000 ? 'took over 30 s' : null);
        say(!problem, `${name}: ${problem ?? report.failure ?? report.status} in ${seconds.toFixed(1)} s`);
      } catch (error) {
        say(false, `${name}: ${(error as Error).message}`);
      }
    }
  };
  await Promise.all([lane(), lane()]);
  const byName = await scan('http://private.himay.test/').catch((error) => error as Error);
  say(!(byName instanceof Error) && byName.report.status === 'failed', 'a name that points inside');

  const hits = (await compose(['logs', '--no-log-prefix', '--since', since, 'canary']))
    .split('\n')
    .filter((line) => line.includes('HIT'));
  say(
    hits.length === 0,
    `the private machine heard ${hits.length ? hits.slice(0, 5).join(', ') : 'nothing'}`,
  );
}

/** With both locks removed the same page must get through. Otherwise the silence above would prove nothing. */
async function control(): Promise<void> {
  console.log('\nBoth removed, to prove these tests can fail');
  await compose(['up', '-d', '--wait', 'egress'], { ATTACK_EGRESS: `node ${OPEN}` });
  const since = new Date().toISOString();
  await scan('http://trap99.test/attack/private');
  const heard = await compose(['logs', '--no-log-prefix', '--since', since, 'canary']);
  say(heard.includes('HIT'), 'the private machine is reached');
}

if (!part || part === 'shipped') await round(true);
for (const url of [
  'http://10.77.0.9/',
  'http://0x0a4d0009/',
  'http://[::ffff:10.77.0.9]/',
  'http://localhost/',
  'file:///etc/passwd',
]) {
  say((await post(url, '198.51.100.250')).status === 422, `typed in: ${url}`);
}
if (part !== 'shipped' && part !== 'none') await round(false);
if (!only) await control();
await compose(['up', '-d', '--wait', 'egress']);
console.log(failures ? `\n${failures} failed` : '\nAll attacks held');
process.exit(failures ? 1 : 0);
