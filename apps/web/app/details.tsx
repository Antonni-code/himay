import { count, type Item, kind, type Mark, size, time } from '@himay/map';
import type { Report } from '@himay/schema';
import { chainOf } from './choice.ts';
import { story } from './plain.ts';
import { KNOWN, PLACES, VALUES } from './words.ts';

const FOUND: Record<Report['facts'][number]['kind'], (detail: string) => string> = {
  'exposed-key': (detail) => `${detail}, value hidden`,
  'source-map': (detail) => `A pointer to the original code: ${detail}`,
  'dev-build': (detail) => `${detail}, in the version for building`,
};

type Props = {
  id: string;
  items: Map<string, Item>;
  marks: Mark[];
  report: Report | undefined;
  onPick: (id: string) => void;
  onFind: (fingerprint: string) => void;
};

export function Details({ id, items, marks, report, onPick, onFind }: Props) {
  const item = items.get(id);
  if (item) return <One {...{ item, items, report, onPick, onFind }} />;
  const group = marks.find((mark) => mark.id === id);
  return group ? <Small group={group} items={items} onPick={onPick} /> : null;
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

type OneProps = { item: Item } & Pick<Props, 'report' | 'items' | 'onPick' | 'onFind'>;

function One({ item, report, items, onPick, onFind }: OneProps) {
  const request = report?.requests.find(({ id }) => id === item.id);
  const about = report?.findings.filter(({ requests }) => requests.includes(item.id)) ?? [];
  const chain = chainOf(items, item.id);
  const { firstByte = null } = request?.timing ?? {};
  const facts = report?.facts.filter((fact) => fact.request === item.id) ?? [];
  return (
    <>
      <p className="kind">
        {kind(item.type)} from {item.self ? 'this site' : item.owner}
      </p>
      <h2>{item.name}</h2>
      <p className="path">{item.url}</p>
      <ul className="told">
        {story(item, request, report?.vitals).map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      {about.length > 0 && (
        <>
          <h3>Part of</h3>
          <ul className="links">
            {about.map(({ fingerprint, title }) => (
              <li key={fingerprint}>
                <button type="button" onClick={() => onFind(fingerprint)}>
                  {title}
                </button>
              </li>
            ))}
          </ul>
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
                {FOUND[what](detail)}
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
        <>
          <details>
            <summary>Exact values</summary>
            <Pairs
              rows={[
                ['Request', `${request.method} ${request.failure ?? request.status ?? 'no answer'}`],
                ['Transferred', `${item.bytes.toLocaleString('en')} bytes`],
                ['Decoded', `${request.decodedBytes.toLocaleString('en')} bytes`],
                ['Start', time(item.start)],
                ['First byte', firstByte !== null && time(firstByte)],
                ['End', item.end === null ? 'still open' : time(item.end)],
                ['Render-blocking', request.renderBlocking && 'yes'],
                ['Owner', item.self ? 'this site' : `${request.owner.name}, ${KNOWN[request.owner.via]}`],
                ['DNS alias', request.owner.alias],
                ['Protocol', request.protocol],
                ['Priority', request.priority],
                ['cache-control', request.headers['cache-control'] ?? 'not set'],
              ]}
            />
          </details>
          <p className="lab">Measured once, in our lab. Real visitors may see other times.</p>
        </>
      )}
    </>
  );
}

function Small({ group, items, onPick }: { group: Mark } & Pick<Props, 'items' | 'onPick'>) {
  const members = group.members.flatMap((id) => items.get(id) ?? []);
  return (
    <>
      <p className="kind">{group.owner}</p>
      <h2>{count(members.length, 'small file')}</h2>
      <p className="path">{size(group.bytes)} together. Shown as one mark to keep the map readable.</p>
      <Links items={members} onPick={onPick} />
    </>
  );
}

export function Links({ items, onPick }: { items: Item[]; onPick: Props['onPick'] }) {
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
