# Phase 22: Unravel

## Goal

After Scan, the ball of yarn visibly comes apart: thread by thread, each to its owner, and smaller with each one (owner, 2026-12-27).

## Done criteria

- A burst of requests leaves the ball one thread at a time, in the order the requests started.
- Yarn stays yarn (owner: "no cheap tricks"): a thread unwinds along its length, keeps its twist and thickness on the way, and never goes through the ball.
- The ball shrinks smoothly with every thread, never grows when the report arrives, and ends at the size it had before.
- 300 threads are out in under 6 seconds. A slow computer does not take longer.
- Reduced motion, replay, a picked finding and the shared video still show the right moment at once.

## Out of scope

Where marks lie, the look of the thread, how the recorder sends its events.

## Files

`packages/map/src/pull.ts` (whose turn it is), `reel.ts` (how far each strand is), `unwind.ts` and `bow.ts` (its shape), `strands.ts`, `scene.ts`, `view.ts`. Off-limits: worker, egress, masking.

## Checklist

- [x] 1. The queue and the size of the ball. Verify: `pnpm vitest run packages/map`
- [x] 2. Look at it, flat and in space, with our own demo recording sent in three bursts
- [x] 3. Real unwinding. Verify: `packages/map/test/unwind.test.ts`, and pictures frame by frame at 2x
- [ ] 4. `pnpm check` and `pnpm e2e`. All pass but one: "three hundred requests stay smooth" is over its limit in about one run of five

## Decisions

- One clock says how far the ball has come apart, and everything that asked "has this started?" reads it. So names, drops, rings and threads cannot disagree.
- Whether a file has arrived still follows the real moment, or a waiting thread would look like a slow file.
- Nobody knows the number of requests while a page loads, so the ball shrinks by a share of what is left. Once the report is there, the last thread leaves it at its smallest.
- The loose part swings over the ball on one side, chosen when the ring is cut. Pulled tight it had to flip from one side of the ball to the other, right through the middle.
- A strand is moved along its way directly, and springs only take care of what else pulls at it. On springs alone it lagged behind and sank into the ball.
- The outermost windings leave first. Loose threads are thicker than before (4 to 10 instead of 2 to 9 px), or their twist could not be seen.
- Strands at rest are left out of the springs, and what lies on the ball is turned and scaled with it instead of wound afresh. The slowest pictures of 300 requests still take longer than before: p99 is 5.8 ms where `main` has 4.3 (middle of 7 runs each, in turns, 4 cores, no graphics card). In those pictures the drawing itself needs 2 to 4 ms and waits for a free core the rest of the time.
- The queue runs by the clock and not by the picture. In pictures, a computer without a graphics card needed 22 seconds for 41 threads.
