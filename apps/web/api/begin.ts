import { checkUrl } from '@himay/address';
import { createScan, type Db, newKey } from '@himay/store';
import { getDomain } from 'tldts';

/** Shown back to the person and kept in the database: the address without anything that was in its query. */
const withoutQuery = (url: URL) => `${url.origin}${url.pathname}${url.search ? '?…' : ''}`;

type Begun = { status: 202 | 422 | 429; reader: string; answer: Record<string, unknown> };

/** Starts a scan, with the same checks and limits for the screens, the command line and agents. */
export async function begin(db: Db, asked: unknown, ip: string, known: string | null): Promise<Begun> {
  const reader = known ?? newKey();
  const checked = checkUrl(typeof asked === 'string' ? asked : '');
  if ('problem' in checked) return { status: 422, reader, answer: { error: checked.problem } };
  const { url } = checked;
  const result = await createScan(db, {
    url: url.href,
    masked: withoutQuery(url),
    target: getDomain(url.hostname, { allowPrivateDomains: true }) ?? url.hostname,
    ip,
    reader,
  });
  if ('refused' in result) return { status: 429, reader, answer: { error: result.refused } };
  const { id } = result;
  const report = `/api/scans/${id}`;
  return { status: 202, reader, answer: { id, reader, events: `${report}/events`, report } };
}
