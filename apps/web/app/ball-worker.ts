import { type Piece, work } from '@himay/map/crew';

// Without a graphics card every pixel of the ball is worked out here, a few rows in each thread.
addEventListener('message', ({ data }: MessageEvent<Piece>) => {
  const done = work(data);
  postMessage(done, { transfer: [done.data.buffer] });
});
