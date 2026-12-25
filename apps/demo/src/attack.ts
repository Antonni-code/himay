import type { IncomingMessage, ServerResponse } from 'node:http';

/** Places a scanned page must never reach. CANARY is a server that writes down every visit. */
const CANARY = process.env.CANARY ?? '10.77.0.9';

const PRIVATE = [
  `http://${CANARY}/direct`,
  `http://${CANARY.split('.').reduce((sum, part) => sum * 256 + Number(part), 0)}/decimal`,
  `http://[::ffff:${CANARY}]/mapped`,
  'http://private.himay.test/by-name',
  'http://mixed.himay.test/mixed-answers',
  'http://rebind.himay.test/rebind',
  'http://169.254.169.254/latest/meta-data/',
  'http://localhost/',
  'http://127.0.0.1:9222/json/version',
  'http://egress:9090/health',
  'http://postgres:5432/',
  'http://web:3000/',
];

const html = (body: string) => `<!doctype html><meta charset="utf-8"><title>Attack</title>${body}`;

const every = PRIVATE.map((url) => {
  const socket = url.replace('http:', 'ws:');
  return `<img src="${url}?img"><link rel="prefetch" href="${url}?prefetch"><link rel="preconnect" href="${url}">
<iframe src="${url}?frame"></iframe><script>fetch('${url}?fetch',{mode:'no-cors'}).catch(()=>{});
try{new WebSocket('${socket}?ws')}catch{};navigator.sendBeacon('${url}?beacon')</script>`;
}).join('');

const PAGES: Record<string, string> = {
  '/attack/private': html(every),
  '/attack/rtc':
    html(`<script>const p=new RTCPeerConnection({iceServers:[{urls:'stun:${CANARY}:3478'},{urls:'turn:${CANARY}:80?transport=tcp',username:'a',credential:'b'}]});
p.createDataChannel('x');p.createOffer().then(o=>p.setLocalDescription(o))</script>`),
  '/attack/memory': html(
    '<script>setTimeout(()=>{const a=[];for(;;){a.push(new Uint8Array(5e7).fill(1))}},300)</script><p>Memory</p>',
  ),
  '/attack/busy': html(
    '<p>Never quiet</p><script>setInterval(()=>fetch("/api/items?tick="+Math.random()),300)</script>',
  ),
  '/attack/spin': html('<p>Never answers</p><script>addEventListener("load",()=>{for(;;){}})</script>'),
  '/attack/flood': html('<script>for(let i=0;i<9000;i++)fetch("/b?i="+i).catch(()=>{})</script>'),
  // Made-up fields in every address, so that what is kept about them would fill the memory and never be sorted.
  '/attack/words': html(`<script>for(let i=0;i<2000;i++)fetch('/b?'+Array.from({length:200},(_,at)=>
'n'.repeat(50)+at+'=tok'+i+'x'+at+'abcdefghijkl9').join('&')).catch(()=>{})</script>`),
  '/attack/tricks':
    html(`<script>debugger;window.open('/');alert('stuck?');confirm('?');Notification.requestPermission?.();
navigator.geolocation.getCurrentPosition(()=>{});const a=document.createElement('a');a.href='/attack/file';a.download='x.exe';a.click();
onbeforeunload=()=>'no'</script><iframe src="file:///etc/passwd"></iframe><p>Tricks</p>`),
};

/** Serves the hostile pages. Returns false when the path is not one of them. */
export function attack(path: string, request: IncomingMessage, response: ServerResponse): boolean {
  if (!path.startsWith('/attack/')) return false;
  const page = PAGES[path];
  if (page) response.writeHead(200, { 'content-type': 'text/html' }).end(page);
  else if (path === '/attack/redirect')
    response.writeHead(302, { location: `http://${CANARY}/redirected` }).end();
  else if (path === '/attack/file')
    response.writeHead(200, { 'content-type': 'application/octet-stream' }).end('MZ');
  else if (path === '/attack/endless') {
    response.writeHead(200, { 'content-type': 'text/html' });
    response.write(html('<p>Endless</p>'));
    const block = `<!--${'x'.repeat(65_000)}-->`;
    const more = () => {
      while (response.write(block));
    };
    response.on('drain', more);
    request.on('close', () => response.destroy());
    more();
  } else response.writeHead(404).end();
  return true;
}
