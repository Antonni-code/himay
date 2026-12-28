# Phase 25: The ball stays

## Goal

The real ball of yarn is always there, and a hand can play with it again (owner, 2026-12-28: "what happened to the yarn ball please recover it from the original then improve", "the hover on yarn ball animations its gone also"). Their start page showed the flat map's wire ball instead of the one in space.

## Done criteria

- A graphics card that drops the drawing gets it back without a reload.
- Slow first moments of a page never decide how it is drawn.
- Hovering rolls the ball and parts its yarn, a press squeezes it and it springs back. In space and flat.
- Whoever has no WebGL2 sees a ball of yarn too, not lines.

## Out of scope

How a scan looks: that is phase 26. Worker, egress and masking are off-limits.

## Files

`packages/map/src`: `space.ts` (keeps the drawing in space alive), `pace.ts`, `touch.ts`, `flat/` (ball, yarn and drops with a brush), `hands.ts`.

## Checklist

- [x] 1. Find out why it fell back: any lost context, a failed first try or three slow frames meant flat until a reload
- [x] 2. Try again after 0.3 s, then ever later, and when somebody comes back. Verify: `packages/map/test/revive.test.ts`, "comes back after the graphics card has dropped it" in `e2e/space.e2e.ts`
- [x] 3. Hover, roll and press. Verify: `packages/map/test/touch.test.ts`
- [x] 4. A flat ball that is wool. Verify: `packages/map/test/weave.test.ts`
- [x] 5. `pnpm check` and `pnpm e2e`

## Decisions

- Which of the causes it was on the owner's computer is not known. All of them are closed.
- Every try gets a canvas of its own: a canvas whose context was refused once never gets another.
- A computer that was too slow gets one other chance after a minute, then is left in peace.
- Software WebGL is refused (`failIfMajorPerformanceCaveat`): it draws two pictures a second, the flat drawing forty.
- The flat ball is worked out pixel by pixel, line by line like the shader. Drawing its windings with canvas paths took ten times as long and looked like tape.
- While the flat ball moves it is only as fine as the computer can follow, and it gets sharp when it lies still. It does not turn by itself.
- The flat map is now drawn in the browser's tests too (it used to be thin lines), so 300 requests cost more there: 3 to 4 ms a picture in the middle. The speed test looks at the replay (p99) and at the scan (p95) apart, because during a scan the scanning browsers share the computer with it.
