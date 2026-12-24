import type { Finding } from '@himay/schema';
import { brokenRequest, duplicateFile, outsideWeight, repeatedRequest } from './calls.ts';
import { missingHeaders, notEncrypted, sourceMap, weakCookie } from './doors.ts';
import { exposedKey, hiddenService, personalData, tokenInAddress, trackerBeforeChoice } from './leaks.ts';
import { type Recording, type Rule, readPage } from './page.ts';
import { blankScreen, frozenPage, lateMainPicture } from './slow.ts';
import { heavyPicture, notCompressed, notKept } from './weight.ts';

export { type Change, type Comparison, compare } from './compare.ts';
export { handoff } from './handoff.ts';
export type { Recording } from './page.ts';

export const RULES: Rule[] = [
  blankScreen,
  brokenRequest,
  duplicateFile,
  exposedKey,
  frozenPage,
  heavyPicture,
  hiddenService,
  lateMainPicture,
  missingHeaders,
  notCompressed,
  notEncrypted,
  notKept,
  outsideWeight,
  personalData,
  repeatedRequest,
  sourceMap,
  tokenInAddress,
  trackerBeforeChoice,
  weakCookie,
];

/** One rule can find fifty heavy pictures. Past this many, more of the same helps nobody. */
const MOST_PER_RULE = 5;

/** Same recording in, same findings out, worst first. A page that never opened has none. */
export function findingsIn(recording: Recording): Finding[] {
  if (recording.status === 'failed') return [];
  const page = readPage(recording);
  return RULES.flatMap((rule) => rule(page).sort(worst).slice(0, MOST_PER_RULE)).sort(worst);
}

const worst = (a: Finding, b: Finding): number =>
  b.impact - a.impact || (a.fingerprint < b.fingerprint ? -1 : a.fingerprint > b.fingerprint ? 1 : 0);

/** The few to start with: at most three, and at most two about the same question. */
export function verdict(findings: Finding[]): Finding[] {
  const top: Finding[] = [];
  for (const finding of findings) {
    if (top.length === 3) break;
    if (top.filter(({ lens }) => lens === finding.lens).length < 2) top.push(finding);
  }
  return top;
}
