import { lookup, Resolver } from 'node:dns/promises';
import { isIP } from 'node:net';
import { createControl } from '../../apps/egress/src/control.ts';
import { Gates } from '../../apps/egress/src/gates.ts';
import { createProxy } from '../../apps/egress/src/proxy.ts';

/** The proxy with its address check torn out, to prove that the firewall under it holds alone. Never shipped. */
const gates = new Gates();
const names = new Resolver();
names.setServers((process.env.EGRESS_DNS ?? '').split(','));
createProxy(gates, async (host) => {
  const addresses = isIP(host) ? [host] : await names.resolve4(host).catch(() => []);
  if (addresses.length) return { addresses: addresses.slice(-1), alias: null };
  const local = await lookup(host, { family: 4 }).catch(() => null);
  return local ? { addresses: [local.address], alias: null } : { refused: 'not-found' };
}).listen(8080, '0.0.0.0');
const { address } = await lookup('egress-control', { family: 4 });
createControl(gates).listen(9090, address, () => console.log('egress ready, UNCHECKED'));
