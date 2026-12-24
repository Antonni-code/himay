'use client';
import { type FormEvent, useState } from 'react';
import { type State, useScan } from './use-scan.ts';
import { FAILURES, LIMITS, PROBLEMS, size, time } from './words.ts';

export function Scanner() {
  const { state, start } = useScan();
  const [url, setUrl] = useState('');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void start(url);
  };
  return (
    <>
      <form onSubmit={submit}>
        <input
          aria-label="Web address"
          autoCapitalize="none"
          autoCorrect="off"
          inputMode="url"
          placeholder="shop.example"
          spellCheck={false}
          value={url}
          onChange={(event) => setUrl(event.target.value)}
        />
        <button type="submit" disabled={state.phase === 'scanning'}>
          {state.phase === 'scanning' ? 'Scanning' : 'Scan'}
        </button>
      </form>
      <p className="status" role="status">
        {sentence(state)}
      </p>
      {state.report && state.id && (
        <a className="json" href={`/api/scans/${state.id}`}>
          Open the report as JSON
        </a>
      )}
      {state.rows.length > 0 && <Rows state={state} />}
    </>
  );
}

function sentence({ phase, problem, rows, report }: State): string {
  if (phase === 'empty')
    return 'Himay opens the page once in a real browser and only watches. It never signs in, clicks or sends a form.';
  if (phase === 'refused') return PROBLEMS[problem ?? ''] ?? PROBLEMS.offline ?? '';
  if (phase === 'scanning') return rows.length ? `${rows.length} requests so far` : 'Opening the page';
  if (!report || report.status === 'failed')
    return FAILURES[report?.failure ?? 'internal'] ?? FAILURES.internal ?? '';
  const bytes = report.requests.reduce((sum, request) => sum + request.bytes, 0);
  const owners = new Set(
    report.requests.filter(({ owner }) => owner.via !== 'same-site').map(({ owner }) => owner.name),
  );
  const main = report.vitals?.lcp
    ? ` The largest thing on screen appeared after ${time(report.vitals.lcp)}.`
    : '';
  const cut = report.limits.map((limit) => LIMITS[limit]).join(' and ');
  const others = owners.size === 1 ? '1 outside service' : `${owners.size} outside services`;
  const count = report.requests.length === 1 ? '1 request' : `${report.requests.length} requests`;
  return `${cut ? `Partial result: ${cut}. Up to then: ` : ''}${count}, ${size(bytes)}, ${others}.${main} Measured once, in our lab.`;
}

function Rows({ state }: { state: State }) {
  return (
    <table>
      <thead>
        <tr>
          <th scope="col">Asked for</th>
          <th scope="col">Who</th>
          <th scope="col">Started</th>
          <th scope="col">Size</th>
        </tr>
      </thead>
      <tbody>
        {state.rows.map((row) => (
          <tr key={row.id} data-open={row.end === undefined && !state.report}>
            <td title={row.url}>{row.url.replace(/^https?:\/\//, '')}</td>
            <td>{state.report?.requests.find(({ id }) => id === row.id)?.owner.name ?? row.owner.name}</td>
            <td>{time(row.timing.asked)}</td>
            <td>{row.failed ? 'failed' : row.bytes === undefined ? '' : size(row.bytes)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
