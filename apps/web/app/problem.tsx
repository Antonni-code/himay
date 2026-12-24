import type { Item } from '@himay/map';
import { handoff } from '@himay/rules';
import type { Finding, Report } from '@himay/schema';
import { useState } from 'react';
import { Links } from './details.tsx';

const SHOWN = 6;
const LAB = new Set(['blank-screen', 'late-main-picture', 'frozen-page']);

type Props = {
  finding: Finding;
  report: Report;
  items: Map<string, Item>;
  onPick: (id: string) => void;
};

/** One finding: what, how sure, where it shows, how to fix it, how to check the fix. */
export function Problem({ finding, report, items, onPick }: Props) {
  const { certainty, lens, title, detail, requests, fix, verify, rule } = finding;
  const [all, setAll] = useState(false);
  const [copied, setCopied] = useState('Copy fix for an agent');
  const found = requests.flatMap((id) => items.get(id) ?? []);
  const copy = () =>
    navigator.clipboard.writeText(JSON.stringify(handoff(finding, report), null, 2)).then(
      () => setCopied('Copied'),
      () => setCopied('The browser did not allow copying'),
    );
  return (
    <>
      <p className={certainty === 'confirmed' && lens === 'leaks' ? 'kind bad' : 'kind'}>
        {certainty === 'confirmed'
          ? 'Confirmed by the recording'
          : 'Possible: it depends on something we cannot see'}
      </p>
      <h2>{title}</h2>
      <p>{detail}</p>
      <h3>How to fix it</h3>
      <p>{fix.summary}</p>
      <p className="path">{fix.target}</p>
      {fix.code && (
        // biome-ignore lint/a11y/noNoninteractiveTabindex: long lines scroll, and the keyboard has to reach them
        <pre tabIndex={0}>{fix.code}</pre>
      )}
      <button type="button" className="act" onClick={copy}>
        <span aria-live="polite">{copied}</span>
      </button>
      <h3>How to check it</h3>
      <p>{verify}</p>
      <h3>Evidence</h3>
      <Links items={all ? found : found.slice(0, SHOWN)} onPick={onPick} />
      {!all && found.length > SHOWN && (
        <button type="button" className="act" onClick={() => setAll(true)}>
          Show all {found.length}
        </button>
      )}
      {LAB.has(rule) && (
        <p className="lab">Lab value: one load in our browser, not what real visitors measured.</p>
      )}
    </>
  );
}
