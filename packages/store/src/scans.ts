import { createHash, randomBytes } from 'node:crypto';
import type { LiveEvent, Report } from '@himay/schema';
import type { Db } from './db.ts';
import { QUEUE, type ScanJob } from './db.ts';

export const KEEP_DAYS = 30;
const PER_MINUTE = 5;

export type Status = 'queued' | 'running' | Report['status'];
export type Refusal = 'too-many' | 'one-at-a-time';

const sha = (text: string) => createHash('sha256').update(text).digest('hex');
export const newKey = () => randomBytes(16).toString('base64url');

/** An address becomes a code that nobody can turn back or match after the day's salt is gone. */
async function hashOf(db: Db, ip: string): Promise<string> {
  const { rows } = await db.pool.query<{ salt: string }>(
    `insert into salts (day, salt) values (current_date, $1)
     on conflict (day) do update set salt = salts.salt returning salt`,
    [newKey()],
  );
  return sha(`${rows[0]?.salt}${ip}`);
}

/** Stores a masked address. The real one lives only in the queue, until the worker has used it. */
export async function createScan(
  db: Db,
  scan: { url: string; masked: string; target: string; ip: string; reader: string },
): Promise<{ id: string } | { refused: Refusal }> {
  const who = await hashOf(db, scan.ip);
  const id = newKey();
  const client = await db.pool.connect();
  try {
    await client.query('begin');
    // Two requests at the same instant must not both see "no scan running".
    await client.query('select pg_advisory_xact_lock(hashtext($1))', [who]);
    const { rows } = await client.query<{ recent: number; open: number }>(
      `select count(*) filter (where created_at > now() - interval '1 minute')::int as recent,
              count(*) filter (where status in ('queued', 'running') and created_at > now() - interval '5 minutes')::int as open
       from scans where who = $1 and created_at > now() - interval '5 minutes'`,
      [who],
    );
    const refused = rows[0]?.open
      ? 'one-at-a-time'
      : (rows[0]?.recent ?? 0) >= PER_MINUTE
        ? 'too-many'
        : null;
    if (refused) {
      await client.query('rollback');
      return { refused };
    }
    await client.query(
      `insert into scans (id, reader, who, url, target, expires_at)
       values ($1, $2, $3, $4, $5, now() + make_interval(days => $6))`,
      [id, sha(scan.reader), who, scan.masked, scan.target, KEEP_DAYS],
    );
    await client.query('commit');
  } catch (error) {
    await client.query('rollback').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
  const job: ScanJob = { id, url: scan.url };
  await db.boss.send(QUEUE, job, { singletonKey: scan.target });
  return { id };
}

/** Null for a stranger as well as for a missing scan, so nobody can learn that one exists. */
export async function readScan(
  db: Db,
  id: string,
  reader: string,
): Promise<{ id: string; url: string; status: Status; report: Report | null } | null> {
  const { rows } = await db.pool.query(
    `select s.id, s.url, s.status, r.report from scans s left join reports r on r.scan_id = s.id
     where s.id = $1 and s.reader = $2 and s.expires_at > now()`,
    [id, sha(reader)],
  );
  return rows[0] ?? null;
}

export async function startScan(db: Db, id: string): Promise<void> {
  await db.pool.query(`update scans set status = 'running', started_at = now() where id = $1`, [id]);
  // The queue held the address as typed. It has done its job, so nothing keeps it.
  await db.pool.query(`update pgboss.job set data = null where name = $1 and data->>'id' = $2`, [QUEUE, id]);
}

export async function finishScan(db: Db, id: string, report: Report): Promise<void> {
  await db.pool.query(
    `with ended as (update scans set status = $2, ended_at = now() where id = $1 returning id)
     insert into reports (scan_id, schema, report) select id, $3, $4 from ended
     on conflict (scan_id) do nothing`,
    [id, report.status, report.schema, JSON.stringify(report)],
  );
}

export async function addEvents(db: Db, id: string, from: number, events: LiveEvent[]): Promise<void> {
  await db.pool.query(
    `insert into scan_events (scan_id, seq, event)
     select $1, $2 + n - 1, event from jsonb_array_elements($3::jsonb) with ordinality as list (event, n)`,
    [id, from, JSON.stringify(events)],
  );
  await db.pool.query(`select pg_notify('scan', $1)`, [id]);
}

export async function readEvents(
  db: Db,
  id: string,
  after: number,
): Promise<{ seq: number; event: LiveEvent }[]> {
  const { rows } = await db.pool.query(
    'select seq, event from scan_events where scan_id = $1 and seq > $2 order by seq limit 1000',
    [id, after],
  );
  return rows;
}

/** Forgets what has served its purpose, and closes scans whose worker died. */
export async function sweep(db: Db): Promise<void> {
  await db.pool.query('delete from scans where expires_at < now()');
  await db.pool.query('delete from salts where day < current_date');
  await db.pool.query(
    `update scans set status = 'failed', ended_at = now()
     where (status = 'running' and started_at < now() - interval '90 seconds')
        or (status = 'queued' and created_at < now() - interval '11 minutes')`,
  );
  await db.pool.query(
    `delete from scan_events e using scans s
     where s.id = e.scan_id and s.ended_at < now() - interval '2 minutes'`,
  );
}
