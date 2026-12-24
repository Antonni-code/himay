import type { Film } from '@himay/map';

/** Smooth enough for springs, and what the apps people share to show anyway. */
const RATE = 30;

/**
 * Draws a film frame by frame and packs it into a file, on this device. Null when the browser cannot encode video.
 * Loaded only when someone makes one.
 */
export async function makeVideo(
  canvas: HTMLCanvasElement,
  film: Film,
  told: (share: number) => void,
  signal: AbortSignal,
): Promise<Blob | null> {
  if (!('VideoEncoder' in window)) return null;
  const media = await import('mediabunny');
  const { width, height } = canvas;
  const quality = new media.Quality('very-high');
  // H.264 in MP4 plays everywhere. The others are for browsers that may not encode it.
  const codec = await media.getFirstEncodableVideoCodec(['avc', 'vp9', 'av1', 'vp8'], {
    width,
    height,
    quality,
  });
  if (!codec) return null;
  const mp4 = codec === 'avc';
  const target = new media.BufferTarget();
  const output = new media.Output({
    format: mp4 ? new media.Mp4OutputFormat() : new media.WebMOutputFormat(),
    target,
  });
  const source = new media.CanvasSource(canvas, { codec, quality });
  output.addVideoTrack(source, { frameRate: RATE });
  await output.start();
  try {
    const frames = Math.ceil(film.seconds * RATE);
    for (let at = 0; at < frames; at++) {
      signal.throwIfAborted();
      film.step(1 / RATE);
      await source.add(at / RATE, 1 / RATE);
      told((at + 1) / frames);
      // The page has to stay alive while this runs.
      if (at % 5 === 0) await new Promise((done) => setTimeout(done));
    }
    await output.finalize();
  } catch (error) {
    await output.cancel().catch(() => undefined);
    throw error;
  }
  return target.buffer && new Blob([target.buffer], { type: mp4 ? 'video/mp4' : 'video/webm' });
}
