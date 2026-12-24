import { resolve4 } from 'node:dns/promises';

const HOST = process.env.BROWSER_HOST ?? 'browser';
const taken = new Map<string, number>();
/** A used browser restarts under the same address; give it a moment before asking again. */
const REST_MS = 500;

const ready = (address: string) =>
  fetch(`http://${address}:9222/`, { signal: AbortSignal.timeout(500) }).then(
    (response) => response.ok,
    () => false,
  );

/** Finds a browser that nobody has used yet. */
export async function takeBrowser(waitMs = 12_000): Promise<{ address: string; release: () => void }> {
  for (const end = Date.now() + waitMs; Date.now() < end; ) {
    for (const address of await resolve4(HOST).catch(() => [])) {
      if ((taken.get(address) ?? 0) > Date.now()) continue;
      taken.set(address, Number.POSITIVE_INFINITY);
      if (await ready(address))
        return { address, release: () => void taken.set(address, Date.now() + REST_MS) };
      taken.delete(address);
    }
    await new Promise((done) => setTimeout(done, 150));
  }
  throw new Error('no browser is free');
}
