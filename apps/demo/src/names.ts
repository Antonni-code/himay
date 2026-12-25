import dgram from 'node:dgram';

const SELF = process.env.DEMO_ADDRESS ?? '25.25.25.10';
const CANARY = process.env.CANARY ?? '10.77.0.9';
let rebinds = 0;

/** Aliases first, then addresses. "rebind" is public the first time and private ever after. */
function answers(name: string): { alias?: string; addresses: string[] } | null {
  if (name === 'private.himay.test') return { addresses: [CANARY] };
  if (name === 'mixed.himay.test') return { addresses: [SELF, CANARY] };
  if (name === 'rebind.himay.test') return { addresses: [rebinds++ === 0 ? SELF : CANARY] };
  if (name === 'metrics.shop.himay.test') return { alias: 'collect.google-analytics.com', addresses: [SELF] };
  return /(?:^|\.)(?:himay|metrics|helper|trap\d+)\.test$|\.example$/.test(name)
    ? { addresses: [SELF] }
    : null;
}

const encode = (name: string) =>
  Buffer.concat([
    ...name.split('.').map((part) => Buffer.concat([Buffer.from([part.length]), Buffer.from(part)])),
    Buffer.from([0]),
  ]);

const record = (name: string, type: number, data: Buffer) => {
  const fixed = Buffer.alloc(10);
  fixed.writeUInt16BE(type, 0);
  fixed.writeUInt16BE(1, 2);
  fixed.writeUInt32BE(0, 4);
  fixed.writeUInt16BE(data.length, 8);
  return Buffer.concat([encode(name), fixed, data]);
};

/** A name server just big enough to play the tricks a hostile one can play. */
export function startNames(): void {
  const socket = dgram.createSocket('udp4');
  socket.on('message', (query, peer) => {
    const labels: string[] = [];
    let at = 12;
    for (let size = query[at] ?? 0; size > 0 && at < query.length; size = query[at] ?? 0) {
      labels.push(query.toString('latin1', at + 1, at + 1 + size));
      at += size + 1;
    }
    const type = query.readUInt16BE(at + 1);
    const name = labels.join('.').toLowerCase();
    const found = answers(name);
    const list: Buffer[] = [];
    if (found?.alias && (type === 1 || type === 5)) list.push(record(name, 5, encode(found.alias)));
    if (found && type === 1) {
      for (const address of found.addresses)
        list.push(record(found.alias ?? name, 1, Buffer.from(address.split('.').map(Number))));
    }
    const head = Buffer.from(query.subarray(0, 12));
    head.writeUInt16BE(found ? 0x8580 : 0x8583, 2);
    head.writeUInt16BE(1, 4);
    head.writeUInt16BE(list.length, 6);
    head.writeUInt32BE(0, 8);
    socket.send(Buffer.concat([head, query.subarray(12, at + 5), ...list]), peer.port, peer.address);
  });
  socket.bind(53);
}
