import type { Finding } from '@himay/schema';
import { brokenRequest, duplicateFile, outsideWeight, repeatedRequest } from './calls.ts';
import { missingHeaders, notEncrypted, sourceMap, weakCookie } from './doors.ts';
import { exposedKey, hiddenService, personalData, tokenInAddress, trackerBeforeChoice } from './leaks.ts';
import { type Recording, type Rule, readPage } from './page.ts';
import { blankScreen, frozenPage, lateMainPicture } from './slow.ts';
import { heavyPicture, notCompressed, notKept } from './weight.ts';
import { devBuild, directDatabase, ownComputer } from './workshop.ts';

export { type Change, type Comparison, compare } from './compare.ts';
export { handoff, message, prompt } from './handoff.ts';
export { type Launch, launch } from './launch.ts';
export type { Recording } from './page.ts';
export { forSharing, type Shared } from './share.ts';
export { isLeak, verdict } from './verdict.ts';

export const RULES: Rule[] = [
  blankScreen,
  brokenRequest,
  devBuild,
  directDatabase,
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
  ownComputer,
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
