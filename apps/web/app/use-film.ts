'use client';
import {
  createFilm,
  type Item,
  type Placed,
  SCALE,
  SHAPES,
  type Shape,
  type Story,
  size,
  toMarks,
} from '@himay/map';
import { forSharing } from '@himay/rules';
import type { Report } from '@himay/schema';
import { type RefObject, useEffect, useMemo, useState } from 'react';
import { colours, solver, wish } from './canvas.ts';

/** One drawing surface for every film: browsers allow only a few, and the map on the page needs its own. */
let surface: HTMLCanvasElement | undefined;
const deep = () => {
  if (wish === 'flat') return {};
  // One that the graphics card has dropped stays lost.
  if (surface?.getContext('webgl2')?.isContextLost()) surface = undefined;
  surface ??= document.createElement('canvas');
  return { deep: surface, fixed: wish === 'full' };
};

export type Making =
  { state: 'unable' | 'failed' } | { state: 'busy'; share: number } | { state: 'made'; file: File };

/** Draws the picture or the video where one can watch, and hands over the file. Nothing leaves this device. */
export function useFilm(
  preview: RefObject<HTMLCanvasElement | null>,
  { report, items, shape, named }: { report: Report; items: Map<string, Item>; shape: Shape; named: boolean },
) {
  const [making, setMaking] = useState<Making>({ state: 'busy', share: 0 });
  const [tries, setTries] = useState(0);

  const { story, marks } = useMemo(() => {
    const { owners, ...shared } = forSharing(report, named);
    const list = [...items.values()].map((item) => ({
      ...item,
      owner: owners.get(item.owner) ?? 'A service',
    }));
    const story: Story = {
      title: shared.site ?? 'What one website really does',
      findings: shared.findings.map(({ text, leak, certainty }) => ({
        text: certainty === 'possible' ? `Possible: ${text.charAt(0).toLowerCase()}${text.slice(1)}` : text,
        red: leak,
      })),
      requests: shared.requests,
      bytes: size(shared.bytes),
      services: shared.services,
      note: shared.cut ? 'Measured in a lab, cut off early' : 'Measured once, in a lab',
    };
    return { story, marks: toMarks(list) };
  }, [report, items, named]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `tries` starts it once more
  useEffect(() => {
    const canvas = preview.current as HTMLCanvasElement;
    const { solve, stop } = solver<Placed>();
    const mine = new AbortController();
    const { signal } = mine;
    setMaking({ state: 'busy', share: 0 });
    const film = () =>
      createFilm(canvas, { shape, marks, story, colours: colours(canvas), solve, ...deep() });
    const draw = async () => {
      if (shape === 'video') {
        const { makeVideo } = await import('./make-video.ts');
        // The preview is what is being filmed, so making it is also the first time it is shown.
        [canvas.width, canvas.height] = [SHAPES.video.w * SCALE, SHAPES.video.h * SCALE];
        const told = (share: number) => setMaking({ state: 'busy', share });
        return makeVideo({ canvas, film, told, signal });
      }
      (await film()).end();
      return new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'));
    };
    const make = async () => {
      await document.fonts.ready;
      signal.throwIfAborted();
      const blob = await draw();
      signal.throwIfAborted();
      if (!blob) return setMaking({ state: 'unable' });
      const name = `himay.${blob.type.split('/')[1]}`;
      setMaking({ state: 'made', file: new File([blob], name, { type: blob.type }) });
    };
    make()
      .catch(() => signal.aborted || setMaking({ state: 'failed' }))
      .finally(stop);
    return () => mine.abort();
  }, [preview, shape, marks, story, tries]);

  return { making, again: () => setTries((old) => old + 1), ratio: SHAPES[shape].w / SHAPES[shape].h };
}
