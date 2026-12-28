# Phase 27: Sharp, and it answers

## Goal

The owner's computer showed the flat drawing, and it looked poor (owner, 2026-12-28: "why ... it looks blurry! distorted! still not ... perfect and satisfying! i told you to surprise me"). The ball was coarse whenever it moved, yarn looked like a striped belt, drops like grey bubbles. The loose yarn had a kink, and names were crossed by their own cords.

## Done criteria

- The flat drawing at 1429 x 882 with two pixels for each one of the page stands beside the one in space, and one has to look twice.
- The ball is sharp while it moves.
- No name is crossed by a thread as long as there is a free place beside its drops.
- The surprise: the yarn answers the hand, everywhere and in both drawings.
- 300 requests stay under 8 ms a picture (p99), and drawing stops when nothing moves.

## Out of scope

The recorder and its events, the panels, the README film. Why a graphics card is not there: that is between the browser and the computer.

## Files

`packages/map/src/flat`: `paper.ts`, `strip.ts`, `yarn.ts`, `shine.ts`, `drops.ts`, `ball.ts`, `alone.ts`, `crew.ts`, `weave.ts`. `packages/map/src`: `ripple.ts`, `swing.ts`, `comb.ts` (the hand), `labels.ts`, `sides.ts`, `names.ts` (names), `panes.ts`, `rope.ts`. `apps/web/app/ball-worker.ts`. Off-limits: worker, egress, masking.

## Checklist

- [x] 1. Build the owner's two pictures again at their size, flat and in space, side by side
- [x] 2. The kink: the end that is held at the address was pushed out from under the ball twice
- [x] 3. Yarn from strips, drops that enlarge it. Verify: look at both drawings side by side
- [x] 4. A crew of threads for the ball. Verify: `packages/map/test/crew.test.ts`
- [x] 5. Names off the threads. Verify: `packages/map/test/labels.test.ts`
- [x] 6. Pluck, pull, waves. Verify: `packages/map/test/comb.test.ts`
- [x] 7. Glass on its way no longer covers the ball. Verify: `packages/map/test/space.test.ts`
- [x] 8. `pnpm check` and `pnpm e2e`

## Decisions

- The ball is not drawn with fewer details while it moves, but by more hands: up to six threads, never more than two less than the computer has. They start when the flat drawing is first needed and end when the one in space is back. Where they cannot start, the page draws the ball by itself as before.
- How fine a moving ball is follows from what the threads really need, and only changes when it is worth it, or it would flicker. A picture of a ball that has moved on is given up.
- The yarn swings as a string does, with a wave that runs along it, instead of every point on a spring of its own. Drops and cords ask the yarn where it is, so they go along without knowing about it.
- A pointer that passes pushes with its speed, so a slow hand that wants to press a drop hardly moves it.
- A crowd has to stay quick: pieces of yarn are as long as its bow allows, small drops are kept as whole pictures, and only one new picture of a drop is made for each picture of the page. Until then a drop looks like another one of its size.
- Small pictures are kept in ordinary memory (`paper.ts`). A browser without a graphics card asks for one each time a canvas is made, and the page waits for the answer.
- Pulling is for play and says nothing about the page, so there is no key for it.
- On a page with a crowd of services only the three largest names are written over threads. The others wait for a free place, and the list has them all.
