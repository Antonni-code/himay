import { writeFile } from 'node:fs/promises';
import { scan } from './stack.ts';

/** Records the shop behind "See an example" as it is loaded right now. Needs `pnpm stack` running. */
const { report } = await scan('http://shop.example/market');
if (report.status !== 'complete') throw new Error(`The recording is ${report.status}. Try again.`);
await writeFile('apps/web/public/example.json', `${JSON.stringify({ ...report, id: 'example' })}\n`);
console.log(`${report.requests.length} requests, ${report.findings.length} findings`);
