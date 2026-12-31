// Makes a file of a picture, away from the page. Used by app/save.ts.
self.onmessage = async ({ data }) => {
  try {
    const canvas = new OffscreenCanvas(data.width, data.height);
    canvas.getContext('2d').drawImage(data, 0, 0);
    postMessage(await canvas.convertToBlob({ type: 'image/png' }));
  } catch {
    postMessage(null);
  }
};
