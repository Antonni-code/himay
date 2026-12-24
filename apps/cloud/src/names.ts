import { parseDeny, refuseAddress } from '@himay/address';
import type { Target } from '../../egress/src/resolve.ts';

const none = parseDeny([]);
const A = 1;
const CNAME = 5;
const AAAA = 28;
type Answer = { type: number; data: string };

async function ask(server: string, name: string, type: 'A' | 'AAAA'): Promise<Answer[]> {
  const response = await fetch(`${server}?${new URLSearchParams({ name, type })}`, {
    headers: { accept: 'application/dns-json' },
    signal: AbortSignal.timeout(3000),
  });
  if (!response.ok) throw new Error(`names: ${response.status}`);
  return ((await response.json()) as { Answer?: Answer[] }).Answer ?? [];
}

/**
 * Where a name leads, judged like apps/egress does: one private answer refuses the whole name. Unlike there, the
 * browser looks the name up again by itself, so this finds a private address but cannot pin a public one.
 */
export async function lookUp(server: string, host: string, both = false): Promise<Target> {
  const answers = (
    await Promise.all([ask(server, host, 'A'), ...(both ? [ask(server, host, 'AAAA')] : [])])
  ).flat();
  const addresses = answers.filter(({ type }) => type === A || type === AAAA).map(({ data }) => data);
  for (const address of addresses) {
    const why = refuseAddress(address, none);
    if (why) return { refused: why };
  }
  if (both && !addresses.length) return { refused: 'not-found' };
  const alias = answers.find(({ type }) => type === CNAME)?.data;
  return { addresses, alias: alias?.toLowerCase().replace(/\.$/, '') ?? null };
}
