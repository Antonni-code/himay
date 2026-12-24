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
