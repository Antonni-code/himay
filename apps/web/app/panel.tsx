import { count, type Item, size, time } from '@himay/map';
import { memo } from 'react';
import type { Choice, Owner } from './choice.ts';
import { More } from './more.tsx';
import { LensNote, Result } from './result.tsx';
import { EXAMPLE, reportAt } from './shelf.ts';
import type { Scan } from './use-scan.ts';
import { Used } from './used.tsx';
import { FAILURES, LIMITS, PROBLEMS, RULES } from './words.ts';

type Props = {
  scan: Scan;
  owners: Owner[];
  choice: Choice;
  onOwner: (name: string) => void;
  onPick: (id: string) => void;
  onFind: (fingerprint: string) => void;
  onAgain: () => void;
  onShare: () => void;
  onOpen: (id: string) => void;
  /** Missing when we no longer know the full address. */
  onRepeat: (() => void) | undefined;
};

const bytesOf = (items: Item[]) => items.reduce((sum, { bytes }) => sum + bytes, 0);

/** One sentence for each state. It is also what a screen reader hears, so it must not change with every request. */
export function sentence({ phase, problem, items, report }: Scan, owners: Owner[]): string {
  if (phase === 'empty')
    return 'Paste a web address and see everyone your page really talks to. Himay opens it once in a real browser and only watches. It never signs in, clicks or sends a form.';
  if (phase === 'refused') return PROBLEMS[problem ?? ''] ?? PROBLEMS.offline ?? '';
  if (phase === 'scanning')
    return items.length ? 'Everything the page asks for is coming in.' : 'Opening the page.';
  if (!report || phase === 'failed')
    return FAILURES[report?.failure ?? 'internal'] ?? FAILURES.internal ?? '';
  const outside = owners.filter(({ self }) => !self).length;
  const cut = report.limits.map((limit) => LIMITS[limit]).join(' and ');
  return `${cut ? `Stopped early: ${cut}. Up to then: ` : ''}It loaded ${count(items.length, 'thing')}, ${size(bytesOf(items))} in all, and talked to ${count(outside, 'outside service')}${outside > 1 ? ', each with a ball of its own' : ''}. Measured once, in our lab.`;
}

export const Panel = memo(function Panel(props: Props) {
  const { scan, owners, choice, onAgain, onOpen, onRepeat, onShare } = props;
  const { phase, host, report } = scan;
  const title = {
    empty: 'Who else is in here?',
    scanning: `Taking ${host || 'the page'} apart`,
    done: host,
    partial: host,
    failed: 'Nothing to take apart',
    refused: 'Himay did not open this',
  }[phase];
  return (
    <section
      className={phase === 'empty' ? 'panel' : 'panel glass'}
      data-glass={phase === 'empty' ? undefined : 'panel'}
      aria-label="Result"
    >
      <div className="roll">
        <h1>{title}</h1>
        <p role="status">{sentence(scan, owners)}</p>
        {phase === 'empty' && (
          <p className="fair">
            Scan only sites you may scan. <a href={RULES}>Terms</a>
          </p>
        )}
        {phase === 'empty' && <Used />}
        {report?.id === EXAMPLE && (
          <p className="example">
            This is a recording of our own demo shop, with mistakes planted on purpose.
            <button type="button" className="main" onClick={onAgain}>
              Scan your own site
            </button>
          </p>
        )}
        {phase === 'scanning' && <Counting scan={scan} owners={owners} />}
        {(phase === 'done' || phase === 'partial') &&
          (choice.lens ? <LensNote {...props} /> : <Result {...props} />)}
        <div className="acts">
          {(phase === 'failed' || phase === 'refused') && (
            <button type="button" className="main" onClick={onAgain}>
              Try another address
            </button>
          )}
          {phase === 'refused' && (
            <button type="button" className="act" onClick={() => onOpen(EXAMPLE)}>
              See an example
            </button>
          )}
          {(phase === 'done' || phase === 'partial') && (
            <button type="button" className="act" onClick={onShare}>
              Share
            </button>
          )}
          {report && onRepeat && (
            <button type="button" className="act" onClick={onRepeat}>
              Scan again
            </button>
          )}
          {report && (
            <a className="act" href={reportAt(report.id)} download="himay-report.json">
              Save the report
            </a>
          )}
        </div>
        {phase !== 'empty' && phase !== 'scanning' && <More />}
      </div>
    </section>
  );
});

function Counting({ scan: { items, paint }, owners }: Pick<Props, 'scan' | 'owners'>) {
  const rows: [string, string][] = [
    [String(items.length), 'things loaded'],
    [size(bytesOf(items)), 'downloaded'],
    [String(owners.filter(({ self }) => !self).length), 'outside services'],
    [paint === undefined ? 'not yet' : time(paint), 'first thing on screen'],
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
