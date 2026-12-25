import type { Finding, Report } from '@himay/schema';

export type Change = {
  name: string;
  unit: 'ms' | 'bytes' | 'count';
  before: number;
  after: number;
  real: boolean;
};
export type Comparison = {
  fixed: Finding[];
  still: Finding[];
  fresh: Finding[];
  changes: Change[];
  /** False when the second scan stopped earlier than the first: then nothing can be called fixed. */
  whole: boolean;
};

const outside = ({ requests }: Report): number =>
  new Set(requests.filter(({ owner }) => owner.via !== 'same-site').map(({ owner }) => owner.name)).size;
const bytes = ({ requests }: Report): number => requests.reduce((sum, request) => sum + request.bytes, 0);

/** Findings that come and go with the time they are about. */
const TIMED: Record<string, string> = {
  'blank-screen': 'first thing on screen',
  'late-main-picture': 'main content on screen',
  'frozen-page': 'not reacting to taps',
};

/**
 * What a change to the site did. One load is noisy: a time only counts as changed past 10% and 100 ms. A finding can
 * only count as fixed when the second scan got as far as the first, and one about a time only when that time changed.
 */
export function compare(before: Report, after: Report): Comparison {
  const now = new Set(after.findings.map(({ fingerprint }) => fingerprint));
  const then = new Set(before.findings.map(({ fingerprint }) => fingerprint));
  const whole = after.status === 'complete' || (after.status === 'partial' && before.status === 'partial');
  const gone = before.findings.filter(({ fingerprint }) => !now.has(fingerprint));
  const changes: Change[] = [];
  const add = (
    name: string,
    unit: Change['unit'],
    a: number | null | undefined,
    b: number | null | undefined,
  ) => {
    if (a == null || b == null) return;
    const gap = Math.abs(b - a);
    changes.push({
      name,
      unit,
      before: a,
      after: b,
      real: unit === 'ms' ? gap > 100 && gap > a * 0.1 : gap > a * 0.01,
    });
  };
  add('first thing on screen', 'ms', before.vitals?.fcp, after.vitals?.fcp);
  add('main content on screen', 'ms', before.vitals?.lcp, after.vitals?.lcp);
  add('not reacting to taps', 'ms', before.vitals?.tbt, after.vitals?.tbt);
  add('downloaded', 'bytes', bytes(before), bytes(after));
  add('things loaded', 'count', before.requests.length, after.requests.length);
  add('outside services', 'count', outside(before), outside(after));
  const moved = new Set(changes.filter(({ real }) => real).map(({ name }) => name));
  const told = ({ rule }: Finding) => TIMED[rule] === undefined || moved.has(TIMED[rule]);
  return {
    whole,
    fixed: whole ? gone.filter(told) : [],
    still: after.findings.filter(({ fingerprint }) => then.has(fingerprint)),
    fresh: after.findings.filter(({ fingerprint }) => !then.has(fingerprint)).filter(told),
    changes,
  };
}
