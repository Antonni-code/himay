# Phase 23: One yarn

## Goal

The ball itself unravels (owner, 2026-12-28: "it still looks like the ball is already there and it's static"). Phase 22 pulled loose threads off a ball that was a drawn surface: it never lost a winding, and nothing at all happened in the 4 to 5 seconds before the first request arrives.

## Done criteria

- Pressing Scan starts the unraveling in the same moment, also when the page takes long to open.
- Every winding that comes off is missing afterwards, and what lay under it is seen.
- The yarn keeps its thickness while the ball gets smaller. A small core is left.
- The ball rolls so that the running end leaves it where it is pulled. Nothing jumps.
- A page that only talks to itself unravels too.
- 300 requests stay under 8 ms a picture (p99), and drawing stops when nothing moves.

## Out of scope

The recorder and its events, the panels, the sound of anything.

## Files

`packages/map/src/ball.ts` (bands, the running end, how the ball rolls), `leash.ts` (the running end in the air), `skin.ts` and `gl/ball.ts` (drawing it), `reel.ts` and `scene.ts` (threads that leave). Off-limits: worker, egress, masking.

## Checklist

- [x] 1. Film the app from Scan to result with a clock of our own, with the event times of a real scan
- [x] 2. The ball as bands that can be used up. Verify: `packages/map/test/ball.test.ts`
- [x] 3. Threads take a winding of the ball with them, and give it back in a replay
- [x] 4. Look at it: quick and busy page, a page without outside services, phone, light and dark, replay, second scan
- [x] 5. `pnpm check` and `pnpm e2e`

## Decisions

- One ball, worked out once on the processor and drawn per pixel. Before, 90 strands lay on a shader that knew nothing of them.
- The number of windings that come off is not the number a real ball of that size would lose, or it would have to spin 80 times a second. The size follows the requests, the windings follow the eye.
- While the page is being opened the ball loses up to 42% of what it can lose, always more slowly. It never runs out, however long the page takes.
- On a busy page small requests are grouped anew all the time. A new group takes over a thread that already hangs at the same owner, instead of pulling another one out of the ball.
- The site's own threads are the ball and are not drawn a second time. One shows only when it leaks or is picked.
- Threads that are out of sight are no longer drawn. After a second scan the old ones were left on the table as a dark tangle.
- The core is smaller than before (15% of the room instead of 23.5%), so threads are longer and one sees that the yarn is used up.
