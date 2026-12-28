# Phase 24: Dew

## Goal

Ball, yarn and drops work together (owner, 2026-12-28: "it just spins", the glass drops look "so weird", but keep them and "redesign overall how they coordinate"; "go beyond AAA+"). In phase 23 the running end left the screen, so the ball seemed to spin in place, and the site's own files were glass marbles stuck on its front.

## Done criteria

- One sees where the yarn goes: what comes off the ball lies on the table, in one piece with it.
- Every drop is on a yarn, and gets to its place along that yarn.
- An outside service is pulled out of the yarn by its own drop.
- The result reads as a map: own files in order along the coil, one bundle per owner around it.
- 300 requests stay under 8 ms a picture (p99), and drawing stops when nothing moves.

## Out of scope

The recorder and its events, the panels, the README film.

## Files

`packages/map/src`: `coil.ts` and `rope.ts` (the long yarn), `dew.ts` and `jelly.ts` (drops on it), `branch.ts` (threads to outside services), `way.ts` (how far everything is), `slots.ts`, `gl/drops.ts` (water). Gone: `leash.ts`, `bow.ts`, `unwind.ts`, `reel.ts`. Off-limits: worker, egress, masking.

## Checklist

- [x] 1. Find out from the owner's screenshot why it reads as spinning
- [x] 2. The yarn on the table, joined to the ball. Verify: `packages/map/test/yarn.test.ts`
- [x] 3. Drops that swell, run and make room for each other
- [x] 4. Outside services that let go of the outer turn
- [x] 5. Water instead of marbles
- [x] 6. Look at it: quick, busy and own-only page, leaks, lenses, picked file, phone, light and dark, flat map, replay, second scan, shared picture and video, start page
- [x] 7. `pnpm check` and `pnpm e2e`

## Decisions

- The ball stays where it is and the yarn is peeled off around it. A ball that rolls needs somewhere to roll to, and on a phone there is no such place.
- The coil runs from its free end inwards, so the first file is at the free end and time is read along the yarn.
- The coil has as many turns as the drops need, two at least. Drops share the yarn there is and move up when it gets longer.
- Threads leave the coil in the direction the yarn runs there. Leaving at any other angle looked like spokes, and crossed the coil.
- The strands of the long yarn share their end points. That way one strand type draws everything, and nothing new had to be invented for its light and shadow.
- The start page's loose end ran over the small text under the headline. It runs behind the address field now.
- The flat map tells the same story with lines and dots, and shows a name only once its thread is there.
- When a page itself comes through a delivery network, the report counts it to that network, and few drops are left on the coil. That is how owners are worked out, not how they are drawn.
