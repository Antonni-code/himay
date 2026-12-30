import { count, type Item, size, time } from '@himay/map';
import { type Change, compare, isLeak, prompt, verdict } from '@himay/rules';
import type { Finding, Report } from '@himay/schema';
import { useMemo, useState } from 'react';
import { type Choice, chainOf, type Owner } from './choice.ts';
import { Copy } from './repair.tsx';
import type { Scan } from './use-scan.ts';
import { Yarn } from './yarn.tsx';

type Props = {
  scan: Scan;
  owners: Owner[];
  choice: Choice;
  onOwner: (name: string) => void;
  onPick: (id: string) => void;
  onFind: (fingerprint: string) => void;
};

function Findings({
  list,
  choice,
  onFind,
  brief,
}: { list: Finding[]; brief?: boolean } & Pick<Props, 'choice' | 'onFind'>) {
  return (
    <ol className={brief ? 'findings brief' : 'findings'}>
      {list.map((finding) => (
        <li key={finding.fingerprint} className={isLeak(finding) ? 'bad' : undefined}>
          <button
            type="button"
            aria-pressed={choice.finding === finding.fingerprint}
            onClick={() => onFind(finding.fingerprint)}
          >
            <b>{finding.title}</b>
            {!brief && <span>{finding.fix.summary}</span>}
            {finding.certainty === 'possible' && <i>Possible</i>}
          </button>
        </li>
      ))}
    </ol>
  );
}

/** What matters most first, at most three. Everything else waits behind a line to open. */
export function Result({ scan: { report, before }, owners, choice, onOwner, onFind }: Props) {
  const findings = report?.findings ?? [];
  const top = useMemo(() => verdict(findings), [findings]);
  const rest = findings.filter((finding) => !top.includes(finding));
  const { fcp = null, lcp = null } = report?.vitals ?? {};
  return (
    <>
      {report && before && <Since before={before} after={report} />}
      {top.length ? (
        <Findings list={top} choice={choice} onFind={onFind} />
      ) : (
        <p className="note">None of our checks found a problem. That is a good sign, not a guarantee.</p>
      )}
      {report && top.length > 1 && (
        <Copy text={prompt(top, report)} name={`Copy all ${top.length} fixes for my AI`} />
      )}
      {rest.length > 0 && (
        <details>
          <summary>{count(rest.length, 'smaller finding')}</summary>
          <Findings list={rest} choice={choice} onFind={onFind} brief />
        </details>
      )}
      <details>
        <summary>Who the page talks to</summary>
        <ul className="owners">
          {owners.map((owner) => (
            <li key={owner.name} className={owner.leak ? 'bad' : undefined}>
              <button
                type="button"
                aria-pressed={choice.owner === owner.name}
                onClick={() => onOwner(owner.name)}
              >
                <Yarn owner={owner} />
                <span>{owner.name}</span>
                <span className="n">
                  {owner.items.length} · {size(owner.bytes)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </details>
      <dl className="stat">
        <div>
          <dt>first thing on screen</dt>
          <dd>{fcp === null ? 'never' : time(fcp)}</dd>
        </div>
        <div>
          <dt>main content on screen</dt>
          <dd>{lcp === null ? 'never' : time(lcp)}</dd>
        </div>
      </dl>
    </>
  );
}

const say = ({ unit }: Change, value: number) =>
  unit === 'ms' ? time(value) : unit === 'bytes' ? size(value) : value.toLocaleString('en');

/** Differences that one noisy load could explain are called the same. */
function Since({ before, after }: { before: Report; after: Report }) {
  const { fixed, still, fresh, changes } = useMemo(() => compare(before, after), [before, after]);
  const [all, setAll] = useState(false);
  const changed = changes.filter(({ real }) => real);
  const told = [
    [fixed.length, 'fixed'],
    [fresh.length, 'new'],
    [still.length, 'still there'],
  ].flatMap(([many, word]) => (many ? `${many} ${word}` : []));
  return (
    <section className="since" aria-label="Since the last scan">
      <p>Since the last scan</p>
      <h2>{told.join(', ') || 'Nothing to compare'}</h2>
      {changed.length > 0 && (
        <dl>
          {changed.map((change) => (
            <div key={change.name}>
              <dt>{change.name}</dt>
              <dd>
                {say(change, change.before)} to <b>{say(change, change.after)}</b>
              </dd>
            </div>
          ))}
        </dl>
      )}
      {fixed.length > 0 && (
        <ul className="fixed">
          {(all ? fixed : fixed.slice(0, 3)).map(({ fingerprint, title }) => (
            <li key={fingerprint}>
              <span className="hidden">Fixed: </span>
              <s data-title={title}>{title}</s>
            </li>
          ))}
        </ul>
      )}
      {!all && fixed.length > 3 && (
        <button type="button" className="act" onClick={() => setAll(true)}>
          Show all {fixed.length} fixed
        </button>
      )}
      <p>{changed.length ? 'Every other' : 'Every'} number is about the same.</p>
    </section>
  );
}

const NONE = {
  slow: 'None of our checks found something slow.',
  calls: 'None of our checks found a wasted trip.',
  leaks: 'No personal data, key or tracker that our checks know was found.',
};

/** Everything found about one question, and what the threads show while it is on. */
export function LensNote({ scan: { items, report }, choice, onPick, onFind }: Props) {
  const lens = choice.lens ?? 'slow';
  const list = report?.findings.filter((finding) => finding.lens === lens) ?? [];
  const chain = useMemo(() => {
    if (lens !== 'calls') return [];
    const all = new Map(items.map((item) => [item.id, item]));
    return items
      .reduce<Item[]>((best, item) => {
        const next = [item, ...chainOf(all, item.id)];
        return next.length > best.length ? next : best;
      }, [])
      .reverse();
  }, [items, lens]);
  return (
    <>
      {list.length ? (
        <Findings list={list} choice={choice} onFind={onFind} brief />
      ) : (
        <p className="note">{NONE[lens]}</p>
      )}
      {lens === 'leaks' && list.length > 0 && (
        <p className="note">Red yarn carries something out. One red strand means it is only possible.</p>
      )}
      {lens === 'calls' && (
        <>
          <p className="note">
            Every colour of yarn is one company. Point at a file to see who asked for it, and what it asked
            for. The longest chain has {count(chain.length, 'step')}:
          </p>
          <ul className="owners">
            {chain.map((item) => (
              <li key={item.id}>
                <button type="button" onClick={() => onPick(item.id)}>
                  <span>{item.name}</span>
                  <span className="n">{item.self ? size(item.bytes) : item.owner}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
