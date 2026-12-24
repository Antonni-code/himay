import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { type Client, createClient, HimayError, isId, jsonForScreens, judged, plain } from '@himay/client';
import { compare } from '@himay/rules';
import { type Finding, Report } from '@himay/schema';
import { printComparison, printReport } from './print.ts';

export const USAGE = `Usage
  himay scan <address>             Open a page once and say what is wrong with it
  himay compare <before> <after>   What a change fixed, broke or left. Takes scan ids or saved reports

Options
  --json                 Print JSON instead of sentences
  --all                  Print every finding, not only the worst three
  --fail-on <kind>       Exit with 1 on: leaks (confirmed leaks), confirmed, any. With compare, only new findings count
  --server <address>     Where Himay runs. Default: HIMAY_URL or http://localhost:3000

Exit codes: 0 fine, 1 --fail-on found something, 2 it could not be done`;

const KINDS: Record<string, (finding: Finding) => boolean> = {
  leaks: ({ certainty, lens }) => certainty === 'confirmed' && lens === 'leaks',
  confirmed: ({ certainty }) => certainty === 'confirmed',
  any: () => true,
};

type Out = { say: (text: string) => void; note: (text: string) => void; client?: Client };

/** Returns the exit code. Results go to `say`, progress and problems to `note`. */
export async function run(args: string[], { say, note, client: given }: Out): Promise<number> {
  try {
    const { values, positionals } = parseArgs({
      args,
      allowPositionals: true,
      options: {
        json: { type: 'boolean', default: false },
        all: { type: 'boolean', default: false },
        help: { type: 'boolean', short: 'h', default: false },
        'fail-on': { type: 'string' },
        server: { type: 'string' },
      },
    });
    const [command, ...rest] = positionals;
    if (values.help) {
      say(USAGE);
      return 0;
    }
    const wanted = values['fail-on'];
    const bad = wanted === undefined ? () => false : KINDS[wanted];
    if (!bad) throw new HimayError('usage', '--fail-on takes leaks, confirmed or any.');
    const client = given ?? createClient(values.server ? { server: values.server } : {});

    if (command === 'scan' && rest.length === 1) {
      const id = await client.start(rest[0] as string);
      note('Opening the page.');
      const report = await client.wait(id);
      if (!report) throw new HimayError('slow', `The scan is taking too long. Its id is ${id}.`);
      say(values.json ? jsonForScreens(report) : printReport(report, values.all));
      if (report.status === 'failed') return 2;
      return report.findings.some(bad) ? 1 : 0;
    }
    if (command === 'compare' && rest.length === 2) {
      const [before, after] = await Promise.all(rest.map((from) => open(from, client)));
      const result = compare(before as Report, after as Report);
      say(values.json ? jsonForScreens(result) : printComparison(result));
      return result.fresh.some(bad) ? 1 : 0;
    }
    note(USAGE);
    return 2;
  } catch (error) {
    note(plain((error as Error).message));
    return 2;
  }
}

async function open(from: string, client: Client): Promise<Report> {
  const text = await readFile(from, 'utf8').catch(() => null);
  if (text === null) {
    if (!isId(from)) throw new HimayError('no-file', `There is no file or scan called ${from}.`);
    return client.finished(from);
  }
  let report: Report;
  try {
    report = Report.parse(JSON.parse(text));
  } catch {
    throw new HimayError('not-a-report', `${from} is not a Himay report. Save one with --json.`);
  }
  return judged(report);
}
