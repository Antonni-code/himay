import { type LayoutInput, layout } from '@himay/map/layout';

// Placing 300 marks takes a quarter of a second, which would freeze the drawing if it ran on the page.
addEventListener('message', ({ data }: MessageEvent<LayoutInput>) => postMessage(layout(data)));
