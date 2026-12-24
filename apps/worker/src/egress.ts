export type EgressResult = {
  bytes: number;
  overLimit: boolean;
  contacts: {
    host: string;
    port: number;
    alias: string | null;
    bytes: number;
    refused: string | null;
    answered: boolean;
  }[];
};

const CONTROL = process.env.EGRESS_CONTROL ?? 'http://egress-control:9090';

const call = (method: string, query: Record<string, string>) =>
  fetch(`${CONTROL}/gate?${new URLSearchParams(query)}`, { method, signal: AbortSignal.timeout(3000) });

export type Gate = { close: () => Promise<EgressResult | null>; overLimit: () => Promise<boolean> };

/** Lets one browser out, for a while and up to a size. */
export async function openGate(client: string, maxBytes: number, ttlMs: number): Promise<Gate> {
  const answer = await call('POST', { client, maxBytes: String(maxBytes), ttlMs: String(ttlMs) });
  if (answer.status !== 201) throw new Error(`egress refused to open (${answer.status})`);
  let result: Promise<EgressResult | null> | null = null;
  return {
    overLimit: () =>
      call('GET', { client })
        .then(async (response) => ((await response.json()) as { overLimit: boolean }).overLimit)
        .catch(() => false),
    close: () => {
      result ??= call('DELETE', { client })
        .then((response) => (response.ok ? (response.json() as Promise<EgressResult>) : null))
        .catch(() => null);
      return result;
    },
  };
}
