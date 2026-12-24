'use client';
import { useCallback, useEffect, useState } from 'react';

/** Where we are in the load. Long loads replay faster, so a replay never takes more than eight seconds. */
export function usePlayer(length: number, run: number) {
  const [at, setAt] = useState(Number.POSITIVE_INFINITY);
  const [playing, setPlaying] = useState(false);
  const time = Math.min(at, length);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new scan starts at its end again
  useEffect(() => {
    setAt(Number.POSITIVE_INFINITY);
    setPlaying(false);
  }, [run]);

  useEffect(() => {
    if (!playing) return;
    const rate = Math.max(1, length / 8000);
    let last = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const passed = Math.min(250, now - last) * rate;
      last = now;
      setAt((old) => old + passed);
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing, length]);

  useEffect(() => {
    if (playing && at >= length) setPlaying(false);
  }, [playing, at, length]);

  const seek = useCallback((to: number) => {
    setPlaying(false);
    setAt(to);
  }, []);
  const toggle = useCallback(() => {
    if (!playing) setAt((old) => (old >= length ? 0 : old));
    setPlaying(!playing);
  }, [playing, length]);
  return { time, playing, seek, toggle };
}
