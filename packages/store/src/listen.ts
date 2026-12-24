import pg from 'pg';

/** One connection that hears "this scan has something new" for everyone watching. */
export function createListener(url = process.env.DATABASE_URL) {
  const watchers = new Map<string, Set<() => void>>();
  let client: pg.Client | null = null;

  const wakeAll = () => {
    for (const set of watchers.values()) for (const wake of set) wake();
  };

  const connect = async (): Promise<void> => {
    const next = new pg.Client({ connectionString: url });
    let lost = false;
    const retry = () => {
      if (lost) return;
      lost = true;
      client = null;
      setTimeout(connect, 1000).unref();
    };
    next.on('error', retry);
    next.on('end', retry);
    next.on('notification', ({ payload }) => {
      for (const wake of watchers.get(payload ?? '') ?? []) wake();
    });
    try {
      await next.connect();
      await next.query('listen scan');
      client = next;
      wakeAll();
    } catch {
      retry();
    }
  };

  return (id: string, wake: () => void): (() => void) => {
    if (!client && watchers.size === 0) void connect();
    const set = watchers.get(id) ?? new Set();
    watchers.set(id, set.add(wake));
    return () => {
      set.delete(wake);
      if (!set.size) watchers.delete(id);
    };
  };
}
