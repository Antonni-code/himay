import { type Item, size, time } from '@himay/map';
import { memo, useMemo } from 'react';
import { type Choice, chainOf, type Owner } from './choice.ts';
import type { Scan } from './use-scan.ts';
import { count, FAILURES, LIMITS, PROBLEMS } from './words.ts';

type Props = {
  scan: Scan;
  owners: Owner[];
  choice: Choice;
  onOwner: (name: string) => void;
  onPick: (id: string) => void;
  onAgain: () => void;
};

const bytesOf = (items: Item[]) => items.reduce((sum, { bytes }) => sum + bytes, 0);

/** One sentence for each state. It is also what a screen reader hears, so it must not change with every request. */
export function sentence({ phase, problem, items, report }: Scan, owners: Owner[]): string {
  if (phase === 'empty')
    return 'Himay opens the page once in a real browser and only watches. It never signs in, clicks or sends a form.';
  if (phase === 'refused') return PROBLEMS[problem ?? ''] ?? PROBLEMS.offline ?? '';
  if (phase === 'scanning') return items.length ? 'Requests are coming in.' : 'Opening the page.';
  if (!report || phase === 'failed')
    return FAILURES[report?.failure ?? 'internal'] ?? FAILURES.internal ?? '';
  const outside = owners.filter(({ self }) => !self).length;
  const cut = report.limits.map((limit) => LIMITS[limit]).join(' and ');
  return `${cut ? `Stopped early: ${cut}. Up to then: ` : ''}${count(items.length, 'request')}, ${size(bytesOf(items))}, ${count(outside, 'outside service')}. Measured once, in our lab.`;
}

export const Panel = memo(function Panel(props: Props) {
  const { scan, owners, choice, onAgain } = props;
  const { phase, host, report } = scan;
  const title = {
    empty: 'See what your site is really doing',
    scanning: `Taking ${host || 'the page'} apart`,
    done: host,
    partial: host,
    failed: 'Nothing to take apart',
    refused: 'Himay did not open this',
  }[phase];
  return (
    <section className="panel" aria-label="Result">
      <h1>{title}</h1>
      <p role="status">{sentence(scan, owners)}</p>
      {phase === 'scanning' && <Counting scan={scan} owners={owners} />}
      {(phase === 'done' || phase === 'partial') &&
        (choice.lens ? <LensNote {...props} /> : <Result {...props} />)}
      {(phase === 'failed' || phase === 'refused') && (
        <button type="button" className="act" onClick={onAgain}>
          Try another address
        </button>
      )}
      {report && (
        <a className="act" href={`/api/scans/${scan.id}`}>
          Open the report as JSON
        </a>
      )}
    </section>
  );
});

function Counting({ scan: { items, paint }, owners }: Pick<Props, 'scan' | 'owners'>) {
  const rows: [string, string][] = [
    [String(items.length), 'requests'],
    [size(bytesOf(items)), 'downloaded'],
    [String(owners.filter(({ self }) => !self).length), 'outside services'],
    [paint === undefined ? 'not yet' : time(paint), 'first paint'],
  ];
  return (
    <dl className="stat">
      {rows.map(([value, name]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Result({ scan: { report }, owners, choice, onOwner }: Props) {
  const { fcp = null, lcp = null } = report?.vitals ?? {};
  return (
    <>
      <dl className="stat">
        <div>
          <dt>first paint</dt>
          <dd>{fcp === null ? 'never' : time(fcp)}</dd>
        </div>
        <div>
          <dt>largest thing on screen</dt>
          <dd>{lcp === null ? 'never' : time(lcp)}</dd>
        </div>
      </dl>
      <h2>Who the page talks to</h2>
      <ul className="owners">
        {owners.map((owner) => (
          <li key={owner.name} className={owner.leak ? 'bad' : undefined}>
            <button
              type="button"
              aria-pressed={choice.owner === owner.name}
              onClick={() => onOwner(owner.name)}
            >
              <span>{owner.name}</span>
              <span className="n">
                {owner.items.length} · {size(owner.bytes)}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

/** Says what the recording holds about one question. Judging it is the rules' job. */
function LensNote({ scan: { items, report }, choice: { lens }, onPick }: Props) {
  const { text, found } = useMemo(() => {
    if (lens === 'slow') {
      const waits = items.filter(({ id }) => report?.requests.find((each) => each.id === id)?.renderBlocking);
      const main = items.find(({ id }) => id === report?.vitals?.lcpRequest);
      const held = waits.length
        ? `First paint waited for ${count(waits.length, 'file')}.`
        : 'No file held back the first paint.';
      const largest = main
        ? ` The largest thing on screen is ${main.name}, shown at ${time(report?.vitals?.lcp ?? 0)}.`
        : '';
      return {
        text: held + largest,
        found: [...(main ? [main] : []), ...waits.filter((item) => item !== main)],
      };
    }
    if (lens === 'leaks') {
      const found = items.filter(({ leak }) => leak);
      const text = found.length
        ? 'Personal data that went to someone else, and keys anyone can read. Dashed means possible.'
        : 'No email address or phone number went to an outside service, and no known key was found.';
      return { text, found };
    }
    const all = new Map(items.map((item) => [item.id, item]));
    const deepest = items.reduce<Item[]>((best, item) => {
      const chain = [item, ...chainOf(all, item.id)];
      return chain.length > best.length ? chain : best;
    }, []);
    const text = `Each thread now starts at the file that asked for it. The longest chain is ${count(deepest.length, 'request')} long.`;
    return { text, found: deepest.reverse() };
  }, [items, report, lens]);
  return (
    <>
      <p className="note">{text}</p>
      <ul className="owners">
        {found.map((item) => (
          <li key={item.id} className={item.leak ? 'bad' : undefined}>
            <button type="button" onClick={() => onPick(item.id)}>
              <span>{item.name}</span>
              <span className="n">{lens === 'leaks' ? item.owner : size(item.bytes)}</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
