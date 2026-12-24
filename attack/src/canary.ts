import dgram from 'node:dgram';
import net from 'node:net';

/** Any line starting with HIT means something got through that must not. */
for (const port of [80, 443, 3478, 5432, 8080]) {
  net
    .createServer((socket) => {
      console.log(`HIT tcp ${port}`);
      socket.on('error', () => {});
      socket.once('data', (data) =>
        console.log(`HIT data ${JSON.stringify(data.toString('latin1').slice(0, 80))}`),
      );
      socket.end('HTTP/1.1 200 OK\r\naccess-control-allow-origin: *\r\ncontent-length: 2\r\n\r\nhi');
    })
    .listen(port);
}
const udp = dgram.createSocket('udp4');
udp.on('message', () => console.log('HIT udp 3478'));
udp.bind(3478);
console.log('canary ready');
