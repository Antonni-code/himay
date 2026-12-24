'use client';
import {
  createFilm,
  type Item,
  type Placed,
  SHAPES,
  type Shape,
  type Story,
  size,
  toMarks,
} from '@himay/map';
import { forSharing } from '@himay/rules';
import type { Report } from '@himay/schema';
import { type RefObject, useEffect, useMemo, useRef, useState } from 'react';
import { colours, solver } from './canvas.ts';

/** One drawing surface for every film: browsers allow only a few, and the map on the page needs its own. */
let surface: HTMLCanvasElement | undefined;
const deep = () => {
  if (new URLSearchParams(location.search).get('draw') === 'flat') return {};
  surface ??= document.createElement('canvas');
  return { deep: surface };
};

export type Making =
  { state: 'idle' | 'unable' | 'failed' } | { state: 'busy'; share: number } | { state: 'made'; file: File };

/** Draws a preview, and turns the same drawing into a file. Nothing leaves this device. */
export function useFilm(
  preview: RefObject<HTMLCanvasElement | null>,
  { report, items, shape, named }: { report: Report; items: Map<string, Item>; shape: Shape; named: boolean },
) {
  const [making, setMaking] = useState<Making>({ state: 'idle' });
  const job = useRef<AbortController | null>(null);

  const { story, marks } = useMemo(() => {
    const { owners, ...shared } = forSharing(report, named);
    const list = [...items.values()].map((item) => ({
      ...item,
      owner: owners.get(item.owner) ?? 'A service',
    }));
    const story: Story = {
      title: shared.site ?? 'What one website really does',
      findings: shared.findings.map(({ text, lens, certainty }) => ({
        text: certainty === 'possible' ? `Possible: ${text.charAt(0).toLowerCase()}${text.slice(1)}` : text,
        red: lens === 'leaks' && certainty === 'confirmed',
      })),
      requests: shared.requests,
      bytes: size(shared.bytes),
      services: shared.services,
      note: shared.cut ? 'Measured in a lab, cut off early' : 'Measured once, in a lab',
    };
    return { story, marks: toMarks(list) };
  }, [report, items, named]);

  useEffect(() => {
    const canvas = preview.current as HTMLCanvasElement;
    const { solve, stop } = solver<Placed>();
    let frame = 0;
    let gone = false;
    setMaking({ state: 'idle' });
    const show = async () => {
      await document.fonts.ready;
      const film = await createFilm(canvas, {
        shape,
        marks,
        story,
        colours: colours(canvas),
        solve,
        ...deep(),
      });
      if (gone) return;
      if (shape === 'picture' || matchMedia('(prefers-reduced-motion: reduce)').matches) film.end();
      else {
        let last = performance.now();
        frame = requestAnimationFrame(function next(now) {
          const more = film.step(Math.min(0.034, Math.max(0.001, (now - last) / 1000)));
          last = now;
          if (more) frame = requestAnimationFrame(next);
        });
      }
      if (shape === 'video') return;
      const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'));
      if (blob && !gone)
        setMaking({ state: 'made', file: new File([blob], 'himay.png', { type: blob.type }) });
    };
    show().catch(() => !gone && setMaking({ state: 'failed' }));
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      job.current?.abort();
      stop();
    };
  }, [preview, shape, marks, story]);

  const make = async () => {
    const mine = new AbortController();
    job.current = mine;
    const { solve, stop } = solver<Placed>();
    setMaking({ state: 'busy', share: 0 });
    try {
      const canvas = document.createElement('canvas');
      const near = preview.current as HTMLCanvasElement;
      const film = await createFilm(canvas, {
        shape,
        marks,
        story,
        colours: colours(near),
        solve,
        ...deep(),
      });
      const { makeVideo } = await import('./make-video.ts');
      const blob = await makeVideo(canvas, film, (share) => setMaking({ state: 'busy', share }), mine.signal);
      if (mine.signal.aborted) return;
      if (!blob) return setMaking({ state: 'unable' });
      const name = blob.type === 'video/mp4' ? 'himay.mp4' : 'himay.webm';
      setMaking({ state: 'made', file: new File([blob], name, { type: blob.type }) });
    } catch {
      if (!mine.signal.aborted) setMaking({ state: 'failed' });
    } finally {
      stop();
    }
  };
  return { making, make, ratio: SHAPES[shape].w / SHAPES[shape].h };
}
