import type { Rect } from '../panes.ts';

/** Milky glass for where no graphics card draws it: what lies behind is blurred by making it small and large again. */
export function createFrost(g: CanvasRenderingContext2D) {
  const sizes = [4, 16].map((by) => ({ by, sheet: document.createElement('canvas') }));

  return ({ x, y, w, h }: Rect, round: number, scale: number) => {
    let from: HTMLCanvasElement = g.canvas;
    let [fx, fy, fw, fh] = [x * scale, y * scale, w * scale, h * scale];
    for (const { by, sheet } of sizes) {
      [sheet.width, sheet.height] = [Math.ceil((w * scale) / by), Math.ceil((h * scale) / by)];
      const small = sheet.getContext('2d') as CanvasRenderingContext2D;
      small.imageSmoothingQuality = 'high';
      small.drawImage(from, fx, fy, fw, fh, 0, 0, sheet.width, sheet.height);
      [from, fx, fy, fw, fh] = [sheet, 0, 0, sheet.width, sheet.height];
    }
    g.save();
    const shape = () => {
      g.beginPath();
      g.roundRect(x, y, w, h, round);
    };
    g.shadowColor = 'rgb(4 6 50 / 42%)';
    [g.shadowBlur, g.shadowOffsetX, g.shadowOffsetY] = [34 * scale, 8 * scale, 18 * scale];
    g.fillStyle = '#c9cbf6';
    shape();
    g.fill();
    g.shadowColor = 'transparent';
    g.clip();
    g.imageSmoothingQuality = 'high';
    g.drawImage(from, x, y, w, h);
    const milk = g.createLinearGradient(x, y, x + w * 0.5, y + h);
    milk.addColorStop(0, 'rgb(255 255 255 / 80%)');
    milk.addColorStop(0.5, 'rgb(255 255 255 / 66%)');
    milk.addColorStop(1, 'rgb(255 255 255 / 72%)');
    g.fillStyle = milk;
    g.fillRect(x, y, w, h);
    // The edge catches the lamp at the upper left, and a little of it at the lower right.
    const edge = g.createLinearGradient(x, y, x + w, y + h);
    edge.addColorStop(0, '#fff');
    edge.addColorStop(0.35, 'rgb(255 255 255 / 25%)');
    edge.addColorStop(0.65, 'rgb(255 255 255 / 15%)');
    edge.addColorStop(1, 'rgb(255 255 255 / 85%)');
    g.strokeStyle = edge;
    g.lineWidth = 3;
    shape();
    g.stroke();
    g.restore();
  };
}
