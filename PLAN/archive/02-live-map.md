# 02 Live map

## Goal

The scan page is the Strand map. A ball of thread comes apart while the page loads, and can be explored afterwards.

## Done criteria

- First thread leaves the ball within 5 s of pressing Scan on the demo shop. Reloading mid-scan loses nothing.
- Timeline, three lenses, details of any request, and a list view that reaches everything the map does.
- 300 marks: drawing work under 8 ms a frame at the 99th percentile here. More than 300 requests are grouped by owner.
- Mouse, touch and keyboard work. With reduced motion nothing travels. Drawing stops when nothing moves.
- Every state: empty, scanning, result, partial, refused, failed.

## Out of scope

Findings and fixes in words (phase 3), sharing, video. The lenses show facts from the recording, not judgements.

## Files to read first / off-limits

`DESIGN.md`, `PLAN/ARCHITECTURE.md`: "Map". Off-limits: `apps/egress`, except to read.

## Steps

- [x] 1. `packages/map`: marks, layout, springs, drawing. Verify: `pnpm check`
- [x] 2. Live events say when a request carries personal data. Verify: `pnpm check`, `pnpm attack`
- [x] 3. Scan page: map, words, timeline, lenses, details, list. Verify: `pnpm e2e`
- [x] 4. Phone, keyboard, reduced motion, every state. Verify: `pnpm e2e`, screenshots
- [x] 5. Speed and critique. Verify: `pnpm e2e`

## Decisions

- While scanning, the layout starts from where things are, so nothing jumps. When the report arrives it is worked out once more from a fixed start, so the same report always looks the same.
- New dependencies: `d3-force` 3.0.1 (ISC, 55 KB unpacked, named in the plan) and two font packages for the fonts in `DESIGN.md` (OFL-1.1, served by us, so no visitor is sent to a font company).
