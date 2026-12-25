import type { Item } from '@himay/map';
import { isLeak } from '@himay/rules';
import type { Finding, Report } from '@himay/schema';
import { useState } from 'react';
import { Links } from './details.tsx';
import { Repair } from './repair.tsx';

const SHOWN = 6;
const LAB = new Set(['blank-screen', 'late-main-picture', 'frozen-page']);

type Props = {
  finding: Finding;
  report: Report;
  items: Map<string, Item>;
  onPick: (id: string) => void;
  /** Missing for the example, and when we no longer know the full address. */
  onRepeat: (() => void) | undefined;
};

/** One finding: what happens, why it matters, how to fix it, how to check, where it shows. */
export function Problem({ finding, report, items, onPick, onRepeat }: Props) {
  const { certainty, title, detail, why, requests, fix, verify, rule } = finding;
  const [all, setAll] = useState(false);
  const found = requests.flatMap((id) => items.get(id) ?? []);
  return (
    <>
      <p className={isLeak(finding) ? 'kind bad' : 'kind'}>
        {certainty === 'confirmed'
          ? 'Himay saw this happen'
          : 'Possible. Part of it cannot be seen from outside'}
      </p>
      <h2>{title}</h2>
      <p>{detail}</p>
      {why && (
        <>
          <h3>Why it matters</h3>
          <p>{why}</p>
        </>
      )}
      <h3>What to do</h3>
      <p>{fix.summary}</p>
      <h3>Who fixes it?</h3>
      <Repair finding={finding} report={report} />
      <h3>How to check it</h3>
      <p>{verify}</p>
      {onRepeat && (
        <button type="button" className="act" onClick={onRepeat}>
          I fixed it, scan again
        </button>
      )}
      <h3>Where it shows</h3>
      <Links items={all ? found : found.slice(0, SHOWN)} onPick={onPick} />
      {!all && found.length > SHOWN && (
        <button type="button" className="act" onClick={() => setAll(true)}>
          Show all {found.length}
        </button>
      )}
      {LAB.has(rule) && <p className="lab">Measured once, in our lab. Real visitors may see other times.</p>}
    </>
  );
}
