'use client';
import type { LiveEvent, Report } from '@himay/schema';
import { useCallback, useEffect, useRef, useState } from 'react';

type Row = Extract<LiveEvent, { type: 'request' }>['request'] & {
  end?: number;
  bytes?: number;
  failed?: boolean;
};
export type State = {
  phase: 'empty' | 'scanning' | 'done' | 'refused';
  problem?: string;
  id?: string;
  rows: Row[];
  report?: Report;
};

export function useScan() {
  const [state, setState] = useState<State>({ phase: 'empty', rows: [] });
  const source = useRef<EventSource | null>(null);
  useEffect(() => () => source.current?.close(), []);

  const start = useCallback(async (url: string) => {
    source.current?.close();
    setState({ phase: 'scanning', rows: [] });
    const refuse = (problem: string) => setState({ phase: 'refused', problem, rows: [] });
    const answer = await fetch('/api/scans', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ url }),
    }).catch(() => null);
    if (!answer) return refuse('offline');
    const { id, error } = await answer.json();
    if (!answer.ok) return refuse(error);

    const rows = new Map<string, Row>();
    const events = new EventSource(`/api/scans/${id}/events`);
    source.current = events;
    events.onmessage = async ({ data }) => {
      const event = JSON.parse(data) as LiveEvent;
      if (event.type === 'request') rows.set(event.request.id, event.request);
      if (event.type === 'end') {
        const row = rows.get(event.id);
        if (row) rows.set(event.id, { ...row, end: event.at, bytes: event.bytes, failed: event.failed });
      }
      setState({ phase: 'scanning', id, rows: [...rows.values()] });
      if (event.type !== 'status' || event.status === 'queued' || event.status === 'running') return;
      events.close();
      const report = await fetch(`/api/scans/${id}`).then((response) => response.json() as Promise<Report>);
      setState({ phase: 'done', id, rows: [...rows.values()], report });
    };
  }, []);

  return { state, start };
}
