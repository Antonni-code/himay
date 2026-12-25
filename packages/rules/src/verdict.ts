import type { Finding } from '@himay/schema';

/** The few to start with: at most three, and at most two about the same question. */
export function verdict(findings: Finding[]): Finding[] {
  const top: Finding[] = [];
  for (const finding of findings) {
    if (top.length === 3) break;
    if (top.filter(({ lens }) => lens === finding.lens).length < 2) top.push(finding);
  }
  return top;
}

/** Findings where something private really is in the wrong hands. Only these are red. */
const LEAKS = new Set(['exposed-key', 'personal-data', 'not-encrypted']);
export const isLeak = ({ rule, certainty }: Pick<Finding, 'rule' | 'certainty'>): boolean =>
  certainty === 'confirmed' && LEAKS.has(rule);
