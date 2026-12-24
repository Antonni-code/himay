import { type Item, kind, type Mark, size, time } from '@himay/map';
import type { Report, Request } from '@himay/schema';
import { useEffect, useRef } from 'react';
import { chainOf } from './choice.ts';
import { count, KNOWN, PLACES, VALUES } from './words.ts';

type Props = {
  id: string;
  items: Map<string, Item>;
  marks: Mark[];
  report: Report | undefined;
  onPick: (id: string) => void;
  onClose: () => void;
};

export function Details({ id, items, marks, report, onPick, onClose }: Props) {
  const sheet = useRef<HTMLElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: every newly opened request starts at the top
  useEffect(() => {
    sheet.current?.scrollTo(0, 0);
    sheet.current?.focus({ preventScroll: true });
  }, [id]);
  const item = items.get(id);
  const group = item ? undefined : marks.find((mark) => mark.id === id);
  const request = report?.requests.find((each) => each.id === id);
  const line = item ? `${kind(item.type)} from ${item.self ? 'this site' : item.owner}` : group?.owner;
  return (
    <aside ref={sheet} className="sheet" tabIndex={-1} aria-label="Selected request">
      <div className="top">
        <span>{line}</span>
        <button type="button" onClick={onClose}>
          Close
        </button>
      </div>
      {item && <One item={item} request={request} report={report} items={items} onPick={onPick} />}
      {group && <Small group={group} items={items} onPick={onPick} />}
    </aside>
  );
}

function Pairs({ rows }: { rows: [string, string | false | null | undefined][] }) {
  return (
    <dl>
      {rows.map(([name, value]) =>
        value ? (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ) : null,
      )}
    </dl>
  );
}

type OneProps = { item: Item; request: Request | undefined } & Pick<Props, 'report' | 'items' | 'onPick'>;

function One({ item, request, report, items, onPick }: OneProps) {
  const chain = chainOf(items, item.id);
  const { firstByte = null } = request?.timing ?? {};
  const facts = report?.facts.filter((fact) => fact.request === item.id) ?? [];
  const main = report?.vitals?.lcpRequest === item.id ? report.vitals.lcp : null;
  const unpacked = request && request.decodedBytes > request.bytes * 1.2 && size(request.decodedBytes);
  return (
    <>
      <h2>{item.name}</h2>
      <p className="path">{item.url}</p>
      <h3>Cost</h3>
      <Pairs
        rows={[
          ['Size', size(item.bytes)],
          ['Unpacked', unpacked],
          ['Asked for at', time(item.start)],
          ['Waited', firstByte !== null && time(firstByte - item.start)],
          ['Finished at', item.end === null ? 'still open' : time(item.end)],
          ['First paint', request?.renderBlocking && 'waited for this file'],
          ['Largest on screen', main !== null && `shown at ${time(main)}`],
        ]}
      />
      {request && (
        <>
          <h3>Evidence</h3>
          <Pairs
            rows={[
              ['Request', `${request.method} ${request.failure ?? request.status ?? 'no answer'}`],
              ['Owner', item.self ? 'this site' : `${request.owner.name}, ${KNOWN[request.owner.via]}`],
              ['Real host', request.owner.alias],
              ['Protocol', request.protocol],
              ['Priority', request.priority],
              ['Cache', request.headers['cache-control'] ?? 'not set'],
            ]}
          />
        </>
      )}
      {request && request.sent.length > 0 && (
        <>
          <h3>What it was sent</h3>
          <ul className="sent">
            {request.sent.map(({ name, place, kind: what, length }, at) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: the same name can be sent twice, and the list never changes
              <li key={at} className={!item.self && /email|phone/.test(what) ? 'bad' : undefined}>
                <code>{name || 'part of the path'}</code> {VALUES[what]}, {count(length, 'character')},{' '}
                {PLACES[place]}
              </li>
            ))}
          </ul>
        </>
      )}
      {facts.length > 0 && (
        <>
          <h3>Found inside</h3>
          <ul className="sent">
            {facts.map(({ kind: what, detail, line }) => (
              <li key={`${detail}${line}`} className={what === 'exposed-key' ? 'bad' : undefined}>
                {what === 'exposed-key' ? `${detail}, value hidden` : `Source map: ${detail}`}
                {line !== null && `, line ${line}`}
              </li>
            ))}
          </ul>
        </>
      )}
      {chain.length > 0 && (
        <>
          <h3>Who asked for it</h3>
          <Links items={chain} onPick={onPick} />
        </>
      )}
      {request && (
        <p className="lab">Lab values: one load in our browser, not what real visitors measured.</p>
      )}
    </>
  );
}

function Small({ group, items, onPick }: { group: Mark } & Pick<Props, 'items' | 'onPick'>) {
  const members = group.members.flatMap((id) => items.get(id) ?? []);
  return (
    <>
      <h2>{count(members.length, 'small request')}</h2>
      <p className="path">{size(group.bytes)} together. Shown as one mark to keep the map readable.</p>
      <Links items={members} onPick={onPick} />
    </>
  );
}

function Links({ items, onPick }: { items: Item[]; onPick: Props['onPick'] }) {
  return (
    <ol className="links">
      {items.map((item) => (
        <li key={item.id}>
          <button type="button" onClick={() => onPick(item.id)}>
            {item.name}
          </button>
        </li>
      ))}
    </ol>
  );
}
