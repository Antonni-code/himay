import { plain } from '@himay/client';
import { type Comparison, verdict } from '@himay/rules';
import type { Finding, Report } from '@himay/schema';
import { FAILURES, LIMITS } from '@himay/schema/states';
import { count, size, time } from '@himay/schema/words';

const mark = ({ certainty, lens }: Finding) => `${lens}${certainty === 'possible' ? ', possible' : ''}`;

const full = (finding: Finding, at: number): string =>
  [
    `${at}. ${finding.title} (${mark(finding)})`,
    `   ${finding.detail}`,
    ...(finding.why ? [`   Why: ${finding.why}`] : []),
    `   Fix: ${finding.fix.exact || finding.fix.summary}`,
    `   Where: ${finding.fix.target}`,
  ].join('\n');

export function printReport(report: Report, all: boolean): string {
  const { requests, findings, vitals, limits, failure, id, status } = report;
  if (status === 'failed') return plain(FAILURES[failure ?? 'internal'] ?? 'The scan failed.');
  const services = new Set(requests.flatMap(({ owner }) => (owner.via === 'same-site' ? [] : owner.name)));
  const bytes = requests.reduce((sum, request) => sum + request.bytes, 0);
  const top = all ? findings : verdict(findings);
  const left = findings.length - top.length;
  const paint = [
    vitals?.fcp != null && `first thing on screen ${time(vitals.fcp)}`,
    vitals?.lcp != null && `main content on screen ${time(vitals.lcp)}`,
  ].filter(Boolean);
  return plain(
    [
      report.finalUrl ?? report.url,
      `${count(requests.length, 'request')}, ${size(bytes)}, ${count(services.size, 'outside service')}`,
      paint.length && `${paint.join(', ')} (lab values, one load)`,
      limits.length && `Stopped early: ${limits.map((limit) => LIMITS[limit]).join(' and ')}.`,
      '',
      ...(top.length
        ? top.map((finding, at) => `${full(finding, at + 1)}\n`)
        : ['No check found a problem.\n']),
      left > 0 && `${count(left, 'smaller finding')}: add --all to see them, --json for everything.`,
      `Scan id: ${id}`,
    ]
      .filter((line) => typeof line === 'string')
      .join('\n'),
  );
}

export function printComparison({ fixed, still, fresh, changes, whole }: Comparison): string {
  const list = (name: string, findings: Finding[]) =>
    findings.length ? [`${name} (${findings.length})`, ...findings.map(({ title }) => `  ${title}`), ''] : [];
  const say = (unit: string, value: number) =>
    unit === 'ms' ? time(value) : unit === 'bytes' ? size(value) : value.toLocaleString('en');
  const moved = changes.filter(({ real }) => real);
  return plain(
    [
      ...(whole ? [] : ['The second scan stopped early, so nothing can be called fixed.', '']),
      ...list('Fixed', fixed),
      ...list('New', fresh),
      ...list('Still there', still),
      ...moved.map(({ name, unit, before, after }) => `${name}: ${say(unit, before)} to ${say(unit, after)}`),
      `${moved.length ? 'Every other number' : 'Every number'} is about the same.`,
    ].join('\n'),
  );
}
