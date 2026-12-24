import { lookup } from 'node:dns/promises';
import { parseDeny } from '@himay/address';
import { createControl } from './control.ts';
import { Gates } from './gates.ts';
import { createProxy } from './proxy.ts';
import { createResolve } from './resolve.ts';

const list = (name: string) =>
  (process.env[name] ?? '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);

const gates = new Gates();
const resolve = createResolve(parseDeny(list('EGRESS_DENY')), list('EGRESS_DNS'));

createProxy(gates, resolve).listen(8080, '0.0.0.0');

// Bound to the control network's own address, which the browser's network has no route to.
const { address } = await lookup(process.env.EGRESS_CONTROL_HOST ?? 'localhost', { family: 4 });
createControl(gates).listen(9090, address, () => console.log('egress ready'));
