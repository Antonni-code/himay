import type { Finding, Report } from '@himay/schema';

/** What must not be online: it harms the owner or the visitors from the first minute, or does not work at all. */
const STOP = new Set(['exposed-key', 'personal-data', 'not-encrypted', 'own-computer', 'dev-build']);

export type Launch = {
  answer: 'stop' | 'look' | 'go';
  /** One sentence for a person. */
  reason: string;
  stop: Finding[];
  look: Finding[];
};

const things = (many: number) => (many === 1 ? '1 thing' : `${many} things`);

/** Is this page ready for strangers? It never says yes for sure, because one look at one page cannot. */
export function launch({ findings, status }: Pick<Report, 'findings' | 'status'>): Launch {
  const stop = findings.filter(({ rule, certainty }) => certainty === 'confirmed' && STOP.has(rule));
  const look = findings.filter(
    (finding) => !stop.includes(finding) && (finding.lens === 'leaks' || finding.impact >= 0.4),
  );
  const cut =
    status === 'complete' ? '' : ' The page never came to rest, so Himay saw only the first part of it.';
  if (stop.length)
    return {
      answer: 'stop',
      reason: `Not yet. Fix ${things(stop.length)} before anyone visits.${cut}`,
      stop,
      look,
    };
  if (look.length)
    return {
      answer: 'look',
      reason: `Nothing here has to stop you. Look at ${things(look.length)} first.${cut}`,
      stop,
      look,
    };
  if (cut) return { answer: 'look', reason: `Nothing bad was seen.${cut}`, stop, look };
  return {
    answer: 'go',
    reason: 'No stop sign on this page. That is one look at one page, and no guarantee.',
    stop,
    look,
  };
}
