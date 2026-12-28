/**
 * How the small pictures are kept: in ordinary memory. Otherwise a browser that has no graphics card asks for one each time
 * a picture is made, and the page has to wait for the answer.
 */
const HERE = { willReadFrequently: true } as const;

export type Paper = [HTMLCanvasElement, CanvasRenderingContext2D];
/** Somewhere to paint a picture that is used again and again. */
export function paper(wide: number, high: number): Paper {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [wide, high];
  return [canvas, canvas.getContext('2d', HERE) as CanvasRenderingContext2D];
}
