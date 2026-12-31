/**
 * The picture as a file. Browsers put off `toBlob` until a page has nothing else to do, which takes seconds while the
 * balls still move. A worker starts at once, and where there is none the browser takes its time.
 */
export async function toPng(canvas: HTMLCanvasElement): Promise<Blob | null> {
  try {
    const picture = await createImageBitmap(canvas);
    const worker = new Worker('/png.js');
    try {
      return await new Promise<Blob>((done, failed) => {
        worker.onmessage = ({ data }) => (data ? done(data) : failed());
        worker.onerror = failed;
        worker.postMessage(picture, [picture]);
      });
    } finally {
      worker.terminate();
    }
  } catch {
    return new Promise((done) => canvas.toBlob(done, 'image/png'));
  }
}
