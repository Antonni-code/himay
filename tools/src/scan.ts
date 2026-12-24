import { Report } from '@himay/schema';

/** pnpm scan <address>  Prints the report as JSON. Progress goes to stderr. */
const [url, base = process.env.HIMAY_URL ?? 'http://localhost:3000'] = process.argv.slice(2);
if (!url) {
  console.error('Usage: pnpm scan <address>');
  process.exit(2);
}
const started = await fetch(`${base}/api/scans`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ url }),
});
const { id, reader, error } = await started.json();
if (!started.ok) {
  console.error(`Refused: ${error}`);
  process.exit(2);
}
const headers = { authorization: `Bearer ${reader}` };
for (let status = 'queued'; status === 'queued' || status === 'running'; ) {
  await new Promise((done) => setTimeout(done, 250));
  const answer = await fetch(`${base}/api/scans/${id}`, { headers }).then((response) => response.json());
  if (answer.status === status) continue;
  status = answer.status;
  console.error(status);
  if (answer.schema) console.log(JSON.stringify(Report.parse(answer), null, 2));
}
