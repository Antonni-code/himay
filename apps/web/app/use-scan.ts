'use client';
import { addEvent, type Item, itemsOf, type Phase } from '@himay/map';
import type { LiveEvent, Report } from '@himay/schema';
import { useCallback, useEffect, useRef, useState } from 'react';
import { forget, keep, reportAt } from './shelf.ts';

export type Scan = {
  /** Goes up with every new scan, so the map knows when to start over. */
  run: number;
  phase: Phase;
  problem?: string;
  id?: string;
  host: string;
  items: Item[];
  /** When the first thing was painted, once we know. */
  paint?: number;
  report?: Report;
  /** The last scan of the same address, to compare with. */
  before?: Report;
};

const hostOf = (url: string): string =>
  url
    .replace(/^\w+:\/\//, '')
    .split(/[/?#]/)[0]
    ?.replace(/^.*@/, '') ?? '';
const PHASES = { complete: 'done', partial: 'partial', failed: 'failed' } as const;
const remember = (id: string | null, before?: string) =>
  history.replaceState(
    null,
    '',
    id ? `?${new URLSearchParams({ s: id, ...(before && { before }) })}` : location.pathname,
  );
const load = async (id: string): Promise<Response> => fetch(reportAt(id));

export function useScan() {
  const [scan, setScan] = useState<Scan>({ run: 0, phase: 'empty', host: '', items: [] });
  const source = useRef<EventSource | null>(null);
  const run = useRef(0);
  const last = useRef<Report | undefined>(undefined);

  const begin = useCallback((next: Omit<Scan, 'run' | 'items'>) => {
    source.current?.close();
    run.current++;
    setScan({ ...next, run: run.current, items: [] });
    return run.current;
  }, []);

  const finish = useCallback((id: string, mine: number, report: Report) => {
    if (mine !== run.current) return;
    const phase = PHASES[report.status];
    const items = phase === 'failed' ? [] : itemsOf(report);
    const before =
      last.current?.url === report.url && last.current.id !== report.id ? last.current : undefined;
    if (phase !== 'failed') last.current = report;
    remember(id, before?.id);
    const host = hostOf(report.finalUrl ?? report.url);
    keep(report, host);
    setScan({
      run: mine,
      phase,
      id,
      host,
      items,
      report,
      ...(before && phase !== 'failed' && { before }),
    });
  }, []);

  const watch = useCallback(
    (id: string, mine: number) => {
      const items = new Map<string, Item>();
      const events = new EventSource(`/api/scans/${id}/events`);
      source.current = events;
      let paint: number | undefined;
      let frame = 0;
      // A page can start fifty requests in one frame. Show them together.
      const show = () => {
        frame = 0;
        if (mine !== run.current) return;
        setScan((scan) =>
          scan.phase === 'scanning' ? { ...scan, items: [...items.values()], ...(paint && { paint }) } : scan,
        );
      };
      const lost = () => {
        if (mine === run.current) begin({ phase: 'refused', problem: 'offline', host: '' });
      };
      events.onmessage = ({ data }) => {
        const event = JSON.parse(data) as LiveEvent;
        addEvent(items, event);
        if (event.type === 'vital' && event.name === 'fcp') paint = event.at;
        if (!frame) frame = requestAnimationFrame(show);
        if (event.type !== 'status' || event.status === 'queued' || event.status === 'running') return;
        events.close();
        load(id)
          .then((response) => response.json() as Promise<Report>)
          .then((report) => finish(id, mine, report), lost);
      };
      events.onerror = () => {
        if (events.readyState === EventSource.CLOSED) lost();
      };
    },
    [begin, finish],
  );

  const start = useCallback(
    async (url: string) => {
      const host = hostOf(url);
      const mine = begin({ phase: 'scanning', host });
      const refuse = (problem: string) => {
        if (mine !== run.current) return;
        remember(null);
        begin({ phase: 'refused', problem, host });
      };
      const answer = await fetch('/api/scans', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ url }),
      }).catch(() => null);
      if (!answer) return refuse('offline');
      const { id, error } = await answer.json().catch(() => ({ error: 'offline' }));
      if (!answer.ok) return refuse(error);
      if (mine !== run.current) return;
      remember(id, last.current?.id);
      setScan((scan) => ({ ...scan, id }));
      watch(id, mine);
    },
    [begin, watch],
  );

  const clear = useCallback(() => {
    remember(null);
    begin({ phase: 'empty', host: '' });
  }, [begin]);

  /** A scan that was already made: an earlier one, the example, or the one from before a reload. */
  const open = useCallback(
    (id: string, before: string | null = null) => {
      const mine = begin({ phase: 'scanning', host: '', id });
      const fetchIt = async () => {
        const old = before
          ? await load(before).then((response) => (response.ok ? response.json() : null))
          : null;
        const response = await load(id);
        if (mine !== run.current) return;
        if (!response.ok) {
          forget(id);
          return void begin({ phase: 'refused', problem: 'gone', host: '' });
        }
        last.current = old?.schema ? old : undefined;
        const known = await response.json();
        if (known.schema) return finish(id, mine, known);
        setScan((scan) => ({ ...scan, host: hostOf(known.url) }));
        watch(id, mine);
      };
      fetchIt().catch(
        () => mine === run.current && begin({ phase: 'refused', problem: 'offline', host: '' }),
      );
    },
    [begin, finish, watch],
  );

  // A reload in the middle of a scan, or after it, lands on the same scan.
  useEffect(() => {
    const asked = new URLSearchParams(location.search);
    const id = asked.get('s');
    if (id) open(id, asked.get('before'));
    return () => source.current?.close();
  }, [open]);

  return { scan, start, clear, open };
}
