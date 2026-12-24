import pg from 'pg';
import { PgBoss } from 'pg-boss';
import { TABLES } from './schema.ts';

export const QUEUE = 'scan';
export type ScanJob = { id: string; url: string };

export type Db = { pool: pg.Pool; boss: PgBoss; close: () => Promise<void> };

/** The only place that reads the connection string. */
export async function openDb(url = process.env.DATABASE_URL): Promise<Db> {
  if (!url) throw new Error('DATABASE_URL is not set');
  const pool = new pg.Pool({ connectionString: url, max: 8 });
  pool.on('error', (error) => console.error('database connection lost:', error.message));
  const client = await pool.connect();
  try {
    // Web and worker start together, so only one of them may create tables at a time.
    await client.query('select pg_advisory_lock(7061)');
    await client.query(TABLES);
  } finally {
    await client.query('select pg_advisory_unlock(7061)').catch(() => {});
    client.release();
  }
  const boss = new PgBoss({ connectionString: url, max: 3 });
  boss.on('error', (error) => console.error('queue:', error.message));
  await boss.start();
  // "singleton" with the site as key: one site is never scanned twice at the same moment.
  await boss.createQueue(QUEUE, {
    policy: 'singleton',
    retryLimit: 0,
    expireInSeconds: 60,
    retentionSeconds: 600,
    deleteAfterSeconds: 60,
  });
  return {
    pool,
    boss,
    close: async () => {
      await boss.stop({ graceful: false });
      await pool.end();
    },
  };
}
