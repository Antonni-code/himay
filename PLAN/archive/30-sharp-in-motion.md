# 30 - Sharp in motion

The flat drawing showed a blurred ball in two moments: while it moved, and for half a second after the page opened.

- [x] 1. The ball that moves gets more time for each picture, and less only next to a crowd of threads (`flat/crew.ts`, `draw.ts`)
- [x] 2. Brave names fewer cores than there are. There the crew has six helpers, whatever the browser says
- [x] 3. The drawing appears once its ball is sharp, and after 1.5 seconds at the latest (`flat/arrival.ts`)
- [x] 4. `pnpm check` and `pnpm e2e`

## Decisions

- A window of 1429 x 882 at two pixels for each, on four slow cores: the moving ball went from 25 to 33 percent of the pixels of the screen, the first picture from 17 to 82. More cores make it finer by themselves. A computer with eight has not been measured.
- Two helpers more on four cores gave a finer ball, but the page itself got slower. So a browser that tells the truth is believed.
- What would help most now is to draw four pixels at once (WebAssembly with SIMD). It needs a compiler in the repository, so it waits until somebody misses it.
