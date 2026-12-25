import { checkUrl } from '@himay/address';
import { createScan, type Db, newKey } from '@himay/store';
import { getDomain } from 'tldts';

/** Kept until there is a report. A path can hold a secret as well, such as a link to set a new password. */
const siteOnly = (url: URL) => (url.href === `${url.origin}/` ? url.href : `${url.origin}/…`);

type Begun = { status: 202 | 422 | 429; reader: string; answer: Record<string, unknown> };

/** Starts a scan, with the same checks and limits for the screens, the command line and agents. */
export async function begin(db: Db, asked: unknown, ip: string, known: string | null): Promise<Begun> {
  const reader = known ?? newKey();
  const checked = checkUrl(typeof asked === 'string' ? asked : '');
  if ('problem' in checked) return { status: 422, reader, answer: { error: checked.problem } };
  const { url } = checked;
  const result = await createScan(db, {
    url: url.href,
    masked: siteOnly(url),
    target: getDomain(url.hostname, { allowPrivateDomains: true }) ?? url.hostname,
    ip,
    reader,
  });
  if ('refused' in result) return { status: 429, reader, answer: { error: result.refused } };
  const { id } = result;
  const report = `/api/scans/${id}`;
  return { status: 202, reader, answer: { id, reader, events: `${report}/events`, report } };
}
