import { count, size, time } from '@himay/map';
import { isLeak } from '@himay/rules';
import type { Report } from '@himay/schema';
import { useState } from 'react';
import type { Owner } from './choice.ts';
import { toneOf } from './yarn.tsx';

const SHOWN = 12;

type Props = {
  owner: Owner;
  /** The name of the site. */
  host: string;
  report: Report | undefined;
  onPick: (id: string) => void;
  onFind: (fingerprint: string) => void;
};

/** One ball: whose it is, what our checks say about it, and every file that is wound into it. */
export function Company({ owner, host, report, onPick, onFind }: Props) {
  const { name, self, items, bytes } = owner;
  const [all, setAll] = useState(false);
  const ids = new Set(items.map(({ id }) => id));
  const about = report?.findings.filter(({ requests }) => requests.some((id) => ids.has(id))) ?? [];
  const files = [...items].sort((a, b) => b.bytes - a.bytes || a.start - b.start);
  const most = Math.max(1, files[0]?.bytes ?? 1);
  const first = items.reduce((least, { start }) => Math.min(least, start), Number.POSITIVE_INFINITY);
  return (
    <>
      <p className="kind">{self ? 'The site itself' : 'Outside service'}</p>
      <h2>{self ? host : name}</h2>
      <p>
        {count(items.length, 'file')}, {size(bytes)} in all. The first was asked for after {time(first)}.
      </p>
      {about.length > 0 && (
        <>
          <h3>What our checks say</h3>
          <ul className="links">
            {about.map((finding) => (
              <li key={finding.fingerprint} className={isLeak(finding) ? 'bad' : undefined}>
                <button type="button" onClick={() => onFind(finding.fingerprint)}>
                  {finding.title}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <h3>In this ball</h3>
      <ol className="weights">
        {(all ? files : files.slice(0, SHOWN)).map((item) => (
          <li key={item.id} className={item.leak === 'confirmed' ? 'bad' : undefined}>
            <button type="button" onClick={() => onPick(item.id)}>
              <span>{item.name}</span>
              <span className="n">{item.failed ? 'failed' : size(item.bytes)}</span>
              <i
                style={{
                  width: `${Math.max(1.5, (item.bytes / most) * 100)}%`,
                  backgroundColor: item.leak === 'confirmed' ? 'var(--red)' : toneOf(owner),
                }}
              />
            </button>
          </li>
        ))}
      </ol>
      {!all && files.length > SHOWN && (
        <button type="button" className="act" onClick={() => setAll(true)}>
          Show all {files.length}
        </button>
      )}
    </>
  );
}
