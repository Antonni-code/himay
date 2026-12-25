import type { Film } from '@himay/map';
import {
  BufferTarget,
  CanvasSource,
  canEncodeVideo,
  Mp4OutputFormat,
  Output,
  Quality,
  WebMOutputFormat,
} from 'mediabunny';

/** Smooth enough for springs, and what the apps people share to show anyway. */
const RATE = 30;

/**
 * H.264 in MP4 plays everywhere. A computer may promise to encode it on its graphics chip and then fail, so the next one is
 * tried after a failure too.
 */
const WAYS = [
  { codec: 'avc', hardwareAcceleration: 'no-preference' },
  { codec: 'avc', hardwareAcceleration: 'prefer-software' },
  { codec: 'vp9', hardwareAcceleration: 'no-preference' },
  { codec: 'vp8', hardwareAcceleration: 'no-preference' },
] as const;

type Job = {
  canvas: HTMLCanvasElement;
  /** Every try starts the story from the beginning. */
  film: () => Promise<Film>;
  told: (share: number) => void;
  signal: AbortSignal;
};

/**
 * Draws a film frame by frame and packs it into a file, on this device. Null when the browser cannot encode video.
 * Import this only when someone makes one: the library behind it is large.
 */
export async function makeVideo(job: Job): Promise<Blob | null> {
  if (!('VideoEncoder' in window)) return null;
  let problem: unknown = null;
  for (const way of WAYS) {
    const { width, height } = job.canvas;
    const options = { width, height, quality: new Quality('very-high'), ...way };
    if (!(await canEncodeVideo(way.codec, options).catch(() => false))) continue;
    try {
      return await encode(job, way);
    } catch (error) {
      job.signal.throwIfAborted();
      console.warn('This way of making a video failed', way, error);
      problem = error;
    }
  }
  if (problem) throw problem;
  return null;
}

async function encode({ canvas, film, told, signal }: Job, way: (typeof WAYS)[number]): Promise<Blob> {
  const mp4 = way.codec === 'avc';
  const target = new BufferTarget();
  const output = new Output({ format: mp4 ? new Mp4OutputFormat() : new WebMOutputFormat(), target });
  const source = new CanvasSource(canvas, { ...way, quality: new Quality('very-high') });
  output.addVideoTrack(source, { frameRate: RATE });
  const story = await film();
  signal.throwIfAborted();
  await output.start();
  try {
    const frames = Math.ceil(story.seconds * RATE);
    for (let at = 0; at < frames; at++) {
      signal.throwIfAborted();
      story.step(1 / RATE);
      await source.add(at / RATE, 1 / RATE);
      told((at + 1) / frames);
      // The page has to stay alive while this runs.
      if (at % 4 === 0) await new Promise((done) => setTimeout(done));
    }
    await output.finalize();
  } catch (error) {
    await output.cancel().catch(() => undefined);
    throw error;
  }
  if (!target.buffer) throw new Error('the video came out empty');
  return new Blob([target.buffer], { type: mp4 ? 'video/mp4' : 'video/webm' });
}
