import type { Report } from '@himay/schema';
import { expect, it } from 'vitest';
import { findingsIn, launch } from '../src/index.ts';
import { app, CASES, key } from './cases.ts';
import { page } from './make.ts';

const asked = (recording: Omit<Report, 'findings'>) =>
  launch({ status: recording.status, findings: findingsIn(recording) });

it('stops for what does harm, and never says yes for sure', () => {
  for (const rule of ['exposed-key', 'personal-data', 'not-encrypted', 'own-computer', 'dev-build'])
    expect(asked(CASES[rule]?.[0] as Report), rule).toMatchObject({ answer: 'stop' });
  for (const rule of ['direct-database', 'source-map', 'missing-headers', 'weak-cookie'])
    expect(asked(CASES[rule]?.[0] as Report), rule).toMatchObject({ answer: 'look', stop: [] });
  expect(asked(page())).toMatchObject({ answer: 'go', reason: expect.stringContaining('no guarantee') });
  // A key that may be public is for a person to judge.
  expect(asked(page([app], key('Google API key'))).answer).toBe('look');
});

it('does not say go when it saw only a part', () => {
  const { answer, reason } = asked({ ...page(), status: 'partial' });
  expect(answer).toBe('look');
  expect(reason).toContain('only the first part');
});
